import { startSession } from 'mongoose';
import { isTransactionSupported } from '../config/db.js';

/**
 * Executes `workFn(session)` inside a MongoDB ACID transaction when supported
 * (replica set / mongos). Falls back cleanly to passing `null` session on standalone instances.
 */
export const runWithOptionalTransaction = async (workFn) => {
  if (!isTransactionSupported()) {
    return workFn(null);
  }

  const session = await startSession();
  try {
    let result;
    await session.withTransaction(async () => {
      result = await workFn(session);
    });
    return result;
  } finally {
    await session.endSession();
  }
};

export default { runWithOptionalTransaction };
