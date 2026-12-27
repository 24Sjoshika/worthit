import { prisma } from "@/lib/db";
import { rankCatalogItems } from "@/lib/recommendation";
import { HomeClient } from "@/components/HomeClient";
import type { CatalogItemView } from "@/lib/types";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  let dbConnected = true;
  let food: CatalogItemView[] = [];
  let stays: CatalogItemView[] = [];
  let travel: CatalogItemView[] = [];
  let rides: CatalogItemView[] = [];
  let groceries: CatalogItemView[] = [];
  let shopping: CatalogItemView[] = [];

  try {
    const items = await prisma.catalogItem.findMany({
      where: { isActive: true },
      include: { offers: { include: { provider: true } } },
    });

    const byCat = (cat: string) =>
      rankCatalogItems(
        items.filter((i) => i.category === cat),
        { sortMode: "best" }
      );

    food = byCat("FOOD").slice(0, 6);
    stays = byCat("STAYS").slice(0, 4);
    travel = byCat("TRAVEL").slice(0, 4);
    rides = byCat("RIDES").slice(0, 4);
    groceries = byCat("GROCERIES").slice(0, 2);
    shopping = byCat("SHOPPING").slice(0, 2);
  } catch {
    dbConnected = false;
  }

  return (
    <HomeClient
      initialFood={food}
      initialStays={stays}
      initialTravel={travel}
      initialRides={rides}
      initialGroceries={groceries}
      initialShopping={shopping}
      dbConnected={dbConnected}
    />
  );
}
