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

    food = byCat("FOOD");
    stays = byCat("STAYS");
    travel = byCat("TRAVEL");
    rides = byCat("RIDES");
    groceries = byCat("GROCERIES");
    shopping = byCat("SHOPPING");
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
