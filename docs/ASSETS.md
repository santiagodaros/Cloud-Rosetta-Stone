# Assets de terceros

Assets 3D que usan los juegos de `/play/` (F4-23), cargados por `src/scripts/play/games.js`. Viven en [`public/assets/3d/`](../public/assets/3d/) y están
listados en [`manifest.json`](../public/assets/3d/manifest.json), con su fuente, licencia y uso.

## Reglas para sumar assets

1. **Solo licencias compatibles con el repo**: CC0 o MIT. Nada con restricción de uso comercial ni
   "solo personal", y nada generado con herramientas cuyo plan limite la redistribución.
2. **Cada archivo en el manifest** con `source`, `license` y `use`. Si la licencia pide conservar el
   aviso (MIT), el `LICENSE.md` original va en la misma carpeta.
3. **Livianos**: HDRI y texturas a 1k, modelos low-poly. Antes de llevarlos a producción, comprimir
   glTF con Draco y texturas a KTX2 o WebP.

## Inventario

| Asset | Tipo | Autor | Licencia | Fuente |
|---|---|---|---|---|
| `fireplace_1k.hdr` | HDRI | Poly Haven | CC0 1.0 | <https://polyhaven.com/a/fireplace> |
| `kloppenheim_06_puresky_1k.hdr` | HDRI | Poly Haven | CC0 1.0 | <https://polyhaven.com/a/kloppenheim_06_puresky> |
| `wood_table_001_*_1k.jpg` (diff, normal GL, rough) | Textura PBR | Poly Haven | CC0 1.0 | <https://polyhaven.com/a/wood_table_001> |
| `metal_plate_*_1k.jpg` (diff, normal GL, rough) | Textura PBR | Poly Haven | CC0 1.0 | <https://polyhaven.com/a/metal_plate> |
| `kenney-platformer/*.glb` (platform-grass-large-round, platform-medium, cloud, flag, grass, coin, character con animaciones) y su `colormap.png` | Modelos | Kenney | MIT | <https://github.com/KenneyNL/Starter-Kit-3D-Platformer> |
| `kenney-city/*.glb` (grass-trees, grass-trees-tall) y su `colormap.png` | Modelos | Kenney | MIT | <https://github.com/KenneyNL/Starter-Kit-City-Builder> |

Poly Haven publica todo bajo CC0: no exige atribución, pero la dejamos igual. Los starter kits de
Kenney se distribuyen con licencia MIT; su aviso de copyright está en el `LICENSE.md` de cada carpeta.
