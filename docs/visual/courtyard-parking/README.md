# Courtyards: no lane markings, cars parked at the sides

Goal: no three-lane markings in yards, and parked cars may block the runner on the side
paths only.

![Yard before; after on max, max, medium and lite](yards.webp)

- **Markings:** the dashed lines are gone in courtyards on every tier (`scenery.ts`). Other places keep them.
- **Parked cars:** a car that used to stand in the middle lane now stands left or right, drawn from the seed. The officer who
  waits behind it steps out into the middle as before, so one side always stays open.
- **Recordings and duel links are kept.** The change is a route set of its own: `city-10` for new runs, `city-11` for the daily run
  (`routes.ts` `sideParking`). They are `city-8` and `city-9` with this one difference; those two stay frozen, so everything
  recorded on them replays as it was played (their pinned digests in the tests did not change).
- **Cost:** new runs are matched with recordings of the current set only, so chains saved on a device before this are no longer
  offered as opponents. They stay stored. The scripted opponents take their place, as after every new set.

**Tests:** new `courtyard-parking.test.ts`. Changed: eight files that name the set of new runs and of the daily run.

**Not verified:** how it feels on a phone.
