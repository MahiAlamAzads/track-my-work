import { getPrisma } from "@/lib/prisma";
import { decryptSecret, hashRecoveryCode } from "@/lib/auth/crypto";
import { verifyTotp } from "@/lib/auth/totp";

export async function verifyAndConsumeSecondFactor(userId: string, code: string): Promise<boolean> {
  const prisma = getPrisma();

  if (!/^\s*\d{6}\s*$/.test(code)) {
    const consumed = await prisma.mfaRecoveryCode.deleteMany({
      where: { userId, codeHash: hashRecoveryCode(code) },
    });
    return consumed.count === 1;
  }

  return prisma.$transaction(async (transaction) => {
    const user = await transaction.user.findUnique({
      where: { id: userId },
      select: {
        mfaEnabled: true,
        mfaSecretEncrypted: true,
        mfaLastUsedCounter: true,
      },
    });
    if (!user?.mfaEnabled || !user.mfaSecretEncrypted) return false;

    const secret = decryptSecret(user.mfaSecretEncrypted);
    const counter = verifyTotp(secret, code, { lastUsedCounter: user.mfaLastUsedCounter });
    if (counter === null) return false;
    const result = await transaction.user.updateMany({
      where: {
        id: userId,
        OR: [{ mfaLastUsedCounter: null }, { mfaLastUsedCounter: { lt: counter } }],
      },
      data: { mfaLastUsedCounter: counter },
    });
    return result.count === 1;
  });
}
