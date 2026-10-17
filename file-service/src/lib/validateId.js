const mongoose = require("mongoose")

/**
 * Users now live in Postgres, so `userId` is a UUID (the client's `users.id`). Repos used to key on
 * a Mongo ObjectId, so both shapes are still accepted while existing data settles onto UUIDs.
 */
const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

const isValidUserId = (userId) =>
    typeof userId === "string" &&
    (UUID_PATTERN.test(userId) || mongoose.Types.ObjectId.isValid(userId))

module.exports = { isValidUserId }
