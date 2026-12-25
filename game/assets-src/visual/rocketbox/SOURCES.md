# Rocketbox sources for the people in the way

Nothing from the library is committed here except its licence ([LICENSE.md](LICENSE.md), MIT). Fetch it into any folder outside the repository and point `RB_SRC` at it.

| What | Where | Identifier | Licence |
|---|---|---|---|
| Avatars: meshes, skeletons, colour textures | https://github.com/microsoft/Microsoft-Rocketbox | commit `0943055db6ec570bcef9f2c8b41c9e5467c808f9`, folder `Assets/Avatars` | MIT, copyright (c) 2020 Microsoft |

Used: `Professions/Police_Male_03`, `Security_Male_01`, `Military_Male_02`, `Military_Male_05`, `Business_Female_03`; `Adults/Female_Adult_06`, `_09`, `_14`. Of each only the `Export/<name>.fbx` mesh and the body and head colour sheets.

```
git clone --depth 1 --filter=blob:none --no-checkout https://github.com/microsoft/Microsoft-Rocketbox rb && cd rb
git checkout HEAD -- $(git ls-tree -r --name-only HEAD | grep -E '^Assets/Avatars/(Professions/(Police_Male_03|Security_Male_01|Military_Male_0[25]|Business_Female_03)|Adults/Female_Adult_(06|09|14))/(Export/[^/]*[0-9]\.fbx|Textures/.*color.*\.tga)$')
cd <repo>/game && RB_SRC=<path to rb> node tools/make-people.mjs
```
