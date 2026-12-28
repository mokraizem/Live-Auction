"use client";

import { SquaresFourIcon } from "@phosphor-icons/react";
import type { Kind } from "../lib/messages.ts";
import button from "./button.module.css";
import styles from "./KindFilter.module.css";
import { kinds as looks } from "./kinds.ts";

type Props = { kinds: Kind[]; filter: Kind | undefined; onFilter: (kind: Kind | undefined) => void };

/** Everything, or one kind of object. Only kinds that are there can be picked. */
export function KindFilter({ kinds, filter, onFilter }: Props) {
  return (
    <div className={styles.filters} role="group" aria-label="Kind of object">
      <button type="button" className={button.button} aria-pressed={!filter} onClick={() => onFilter(undefined)}>
        <SquaresFourIcon size={20} weight="fill" aria-hidden />
        Everything
      </button>
      {(Object.keys(looks) as Kind[])
        .filter((kind) => kind === filter || kinds.includes(kind))
        .map((kind) => {
          const { name, icon: Icon } = looks[kind];
          return (
            <button key={kind} type="button" className={button.button} style={{ ["--paper" as string]: `var(--${kind})` }} aria-pressed={filter === kind} onClick={() => onFilter(filter === kind ? undefined : kind)}>
              <Icon size={20} weight="fill" aria-hidden />
              {name}
            </button>
          );
        })}
    </div>
  );
}
