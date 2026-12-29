import type { Sql } from "postgres";
import type { Namespace } from "socket.io";
import { ClusterAdapterWithHeartbeat, type ClusterMessage, type ClusterResponse } from "socket.io-adapter";

const LONGEST = 7900; // bytes; Postgres refuses 8000

type Post = { message: ClusterMessage } | { response: ClusterResponse; to: string };

/**
 * Lets several socket servers act as one. What one sends to a room goes through the database (LISTEN and NOTIFY),
 * so it also reaches the people whose socket is on another server. Needs a direct connection, not a pooler.
 */
export function clusterOver(sql: Sql) {
  class DatabaseAdapter extends ClusterAdapterWithHeartbeat {
    #listening = sql.listen("sockets", (text) => this.#read(text).catch((error) => console.error("message between servers lost", error)));

    constructor(nsp: Namespace) {
      super(nsp, {});
    }

    override async init() {
      await this.#listening; // before saying hello, so the answers are heard
      super.init();
    }

    override close() {
      super.close(); // says goodbye to the others first
      void this.#listening.then((listening) => listening.unlisten()).catch(() => {});
    }

    async #send(post: Post) {
      const text = JSON.stringify(post);
      if (Buffer.byteLength(text) < LONGEST) await sql.notify("sockets", text);
      else await sql`with kept as (insert into relay (body) values (${text}) returning id) select pg_notify('sockets', id::text) from kept`;
    }

    async #read(text: string) {
      const body = text.startsWith("{") ? text : (await sql`select body from relay where id = ${text}`)[0]?.body;
      if (!body) return;
      const post = JSON.parse(body) as Post;
      if ("message" in post) this.onMessage(post.message);
      else if (post.to === this.uid) this.onResponse(post.response);
    }

    override async doPublish(message: ClusterMessage) {
      await this.#send({ message });
      return "";
    }

    override doPublishResponse(to: string, response: ClusterResponse) {
      return this.#send({ response, to });
    }
  }
  return DatabaseAdapter;
}
