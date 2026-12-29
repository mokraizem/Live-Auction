insert into items (slug, title, kind, made, condition, start_cents, step_cents, run_seconds, picture) select *, '/lots/' || slug || '.webp' from (values
  ('chess', 'Marble chess set with glass tops', 'toy', 'Marble, glass and brass', 'One corner of the board chipped', 42000, 1000, 510),
  ('wall-lamp', 'Copper wall lamp', 'lamp', 'Brushed copper, clear glass', 'Shallow dent in the shade', 7500, 500, 330),
  ('chair', 'Purple damask chair', 'furniture', 'Walnut, woven damask', 'One leg glued at the top', 16000, 500, 390),
  ('velvet-sofa', 'Curved velvet sofa', 'furniture', 'Blue velvet, steel legs', 'Faint stain on the long end', 64000, 2000, 570),
  ('leather-sofa', 'Carved leather sofa', 'furniture', 'Oak, leather, printed cotton', 'Leather cracked on the arms', 88000, 2000, 630),
  ('teacup', 'Teacup with grey flowers', 'other', 'Porcelain with a gold rim', 'Gold rubbed thin on one side', 2400, 200, 270),
  ('corset', 'Red corset on its stand', 'other', 'Brocade, leather and brass', 'One side chain mended', 13500, 500, 435)
) as more (slug, title, kind, made, condition, start_cents, step_cents, run_seconds);
