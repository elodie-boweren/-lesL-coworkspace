const { PrismaClient } = require('@prisma/client');

/** Shared Prisma client (infrastructure). Domain code should use repositories, not this directly. */
const prisma = new PrismaClient();

module.exports = { prisma };
