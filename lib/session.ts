// lib/session.ts
import prisma from "./prisma";

let sessionTableEnsured = false;
let sessionTablePromise: Promise<void> | null = null;

export async function ensureSessionTable(): Promise<void> {
  if (sessionTableEnsured) return;
  if (!sessionTablePromise) {
    sessionTablePromise = prisma
      .$executeRawUnsafe(`
        CREATE TABLE IF NOT EXISTS \`Session\` (
          \`id\` VARCHAR(191) NOT NULL,
          \`shop\` VARCHAR(191) NOT NULL,
          \`state\` VARCHAR(191) NULL,
          \`isOnline\` BOOLEAN NOT NULL DEFAULT false,
          \`scope\` VARCHAR(191) NULL,
          \`expires\` DATETIME(3) NULL,
          \`accessToken\` VARCHAR(191) NOT NULL,
          \`userId\` BIGINT NULL,
          \`firstName\` VARCHAR(191) NULL,
          \`lastName\` VARCHAR(191) NULL,
          \`email\` VARCHAR(191) NULL,
          \`accountOwner\` BOOLEAN NOT NULL DEFAULT false,
          \`locale\` VARCHAR(191) NULL,
          \`collaborator\` BOOLEAN NULL DEFAULT false,
          \`emailVerified\` BOOLEAN NULL DEFAULT false,
          \`createdAt\` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
          \`updatedAt\` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
          PRIMARY KEY (\`id\`),
          UNIQUE INDEX \`Session_shop_key\` (\`shop\`)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
      `)
      .then(async () => {
        const requiredCols: Array<[string, string]> = [
          ["state", "VARCHAR(191) NULL"],
          ["isOnline", "BOOLEAN NOT NULL DEFAULT false"],
          ["scope", "VARCHAR(191) NULL"],
          ["expires", "DATETIME(3) NULL"],
          ["userId", "BIGINT NULL"],
          ["firstName", "VARCHAR(191) NULL"],
          ["lastName", "VARCHAR(191) NULL"],
          ["email", "VARCHAR(191) NULL"],
          ["accountOwner", "BOOLEAN NOT NULL DEFAULT false"],
          ["locale", "VARCHAR(191) NULL"],
          ["collaborator", "BOOLEAN NULL DEFAULT false"],
          ["emailVerified", "BOOLEAN NULL DEFAULT false"],
          ["createdAt", "DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3)"],
          ["updatedAt", "DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3)"],
        ];
        const existingCols = (await prisma.$queryRawUnsafe(
          "SHOW COLUMNS FROM `Session`"
        )) as Array<{ Field: string }>;
        const existingSet = new Set(existingCols.map((c) => String(c.Field)));
        for (const [colName, colDef] of requiredCols) {
          if (!existingSet.has(colName)) {
            await prisma.$executeRawUnsafe(
              `ALTER TABLE \`Session\` ADD COLUMN \`${colName}\` ${colDef}`
            );
          }
        }
        sessionTableEnsured = true;
      })
      .catch((err) => {
        sessionTablePromise = null;
        console.error("Failed to ensure Session table:", err);
      });
  }
  await sessionTablePromise;
}

export async function getValidSession(shop: string) {
  if (!shop || typeof shop !== "string") {
    return null;
  }

  try {
    await ensureSessionTable();
    const session = await prisma.session.findUnique({
      where: { shop },
    });
    return session;
  } catch (error) {
    console.error(`Failed to get session for shop ${shop}:`, error);
    return null;
  }
}
