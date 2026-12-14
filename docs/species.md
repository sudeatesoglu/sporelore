# The species

Every event grows into a real species. The kind of event and the work it was about decide which ones are possible, and the id of the event decides among them. The same event is always the same mushroom.

What the work was about comes from the title, read as a [Conventional Commit](https://www.conventionalcommits.org) (`fix: ring once`), or else from the labels (`bug`). When neither says anything, a species marked as wild appears as a surprise.

| Species | Latin name | Grows for | Work | Wild | Why |
|---|---|---|---|---|---|
| Fly agaric | *Amanita muscaria* | pull-request | feature | yes | The one everybody knows from stories. |
| Caesar’s mushroom | *Amanita caesarea* | pull-request | feature | yes | A treat since the days of ancient Rome. |
| Panther cap | *Amanita pantherina* | pull-request | feature | yes | The brown relative of the fly agaric. |
| Penny bun | *Boletus edulis* | pull-request | fix, performance | yes | Firm, reliable and always welcome. |
| Parasol | *Macrolepiota procera* | pull-request | docs | yes | Stands so tall that you find it from far away. |
| Wood blewit | *Lepista nuda* | pull-request | refactoring, style, chore | yes | Turns fallen leaves into good soil. |
| Shaggy ink cap | *Coprinus comatus* | pull-request | build, chore | yes | Dissolves into black ink when its work is done. |
| Morel | *Morchella esculenta* | pull-request | tests, ci | yes | One of the first to appear in spring. |
| Saffron milk cap | *Lactarius deliciosus* | issue | fix | no | Bleeds orange milk when it is hurt. |
| Chanterelle | *Cantharellus cibarius* | issue | feature | yes | Smells of apricots, and people walk far to find it. |
| Scarlet elf cup | *Sarcoscypha austriaca* | issue | feature | yes | A bright red cup at the end of winter. |
| Brittlegill | *Russula* | issue | feature, docs, tests, performance, refactoring, style, build, ci, chore | yes | Comes in almost every colour. |
| Honey fungus | *Armillaria mellea* | commit | feature | yes | Grows in crowds from one large network under the ground. |
| Amethyst deceiver | *Laccaria amethystina* | commit | feature | yes | Deep violet when fresh, pale when it dries. |
| Sulphur tuft | *Hypholoma fasciculare* | commit | fix | yes | Takes over where wood has died. |
| Common bonnet | *Mycena galericulata* | commit | docs | yes | Small and delicate, and easy to overlook. |
| Glowing bonnet | *Mycena chlorophos* | review | any | yes | Shines green in the dark. |
| Turkey tail | *Trametes versicolor* | release | any | yes | Grows on old stumps, in rings of many colours. |

An issue or pull request that is still open is a closed button under its veil, whatever its species. It opens when the work is done. Work that was given up is a mushroom that has dried out: it keeps its shape and loses its colour.

## Adding a species

1. Add an entry to [`packages/core/src/species/table.ts`](../packages/core/src/species/table.ts). Use a real species with its Latin name, and a note that is true.
2. Add its line to the table above. A test compares the two.
3. Add a file with its look to [`packages/garden/src/scene/mushrooms/species`](../packages/garden/src/scene/mushrooms/species): the shapes, the surface and its colours in nature. Then add the look to `looks.ts` beside that folder.
4. Run `pnpm dev` and open `/species.html`. It shows every species side by side, so you can see whether yours is easy to recognise.

The rules do not have to change, and neither do existing gardens: a new species wins some events for itself, and every other mushroom stays what it was.

**Never change an `id`.** Events choose their species by it, so a new id would change mushrooms that people know. Names and notes can be corrected at any time.
