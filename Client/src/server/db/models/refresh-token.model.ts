import "server-only";

import mongoose from "mongoose";

/**
 * One row per issued refresh token. Rotation revokes the old row and writes a new one, so the
 * history of a session is reconstructable and a replayed token is detectable.
 *
 * Mongo's TTL index removes expired rows automatically, so no migration or cleanup job is needed.
 */
const refreshTokenSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    tokenHash: {
      type: String,
      required: true,
      unique: true,
    },
    deviceInfo: {
      type: String,
      default: "Unknown device",
    },
    userAgent: {
      type: String,
      default: "",
    },
    expiresAt: {
      type: Date,
      required: true,
    },
    lastUsedAt: {
      type: Date,
      default: null,
    },
    revokedAt: {
      type: Date,
      default: null,
    },
    revokeReason: {
      type: String,
      default: null,
    },
    rotatedAt: {
      type: Date,
      default: null,
    },
    /** Hash of the token that replaced this one, so reuse can be traced back to the live token. */
    replacedByTokenHash: {
      type: String,
      default: null,
    },
  },
  { timestamps: true, collection: "refresh_tokens" },
);

refreshTokenSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

export type RefreshTokenDocument = mongoose.Document & {
  _id: mongoose.Types.ObjectId;
  userId: mongoose.Types.ObjectId;
  tokenHash: string;
  deviceInfo: string;
  userAgent: string;
  expiresAt: Date;
  lastUsedAt: Date | null;
  revokedAt: Date | null;
  rotatedAt: Date | null;
};

export const RefreshToken = mongoose.models.RefreshToken || mongoose.model("RefreshToken", refreshTokenSchema);