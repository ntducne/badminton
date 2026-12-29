import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { MongoClient } from 'mongodb';
import bcrypt from 'bcryptjs';

const databaseName = `badminton_stage1_test_${process.pid}`;
const port = 32000 + (process.pid % 1000);
const baseUrl = `http://127.0.0.1:${port}`;
const mongoUri = process.env.MONGODB_URI;

if (!mongoUri) throw new Error('MONGODB_URI is required');

const client = new MongoClient(mongoUri);
let server;
let connected = false;
let serverOutput = '';

function fixtureSession(id, ballsUsed) {
  const now = new Date().toISOString();
  return {
    id,
    quarterId: 'q-test',
    venueId: 'v-test',
    venueName: 'Sân test',
    sessionCode: id,
    sessionDate: '2026-09-17',
    startTime: '18:00',
    endTime: '20:00',
    status: 'OPEN',
    version: 0,
    settlementVersion: 0,
    targetPlayers: 1,
    guestSurcharge: 10000,
    totalCourtFee: 100000,
    totalShuttleFee: ballsUsed * 10000,
    totalDrinkFee: 0,
    totalOtherFee: 0,
    totalExpense: 100000 + ballsUsed * 10000,
    totalGuestRevenue: 0,
    isSettled: false,
    courts: [{ id: `${id}:court`, sessionId: id, courtName: 'Sân 1', hours: 1, hourlyRate: 100000, totalCost: 100000 }],
    participants: [{
      id: `${id}:guest`, sessionId: id, userName: 'Guest Test', userPhone: '0999999999', isGuest: true,
      attendanceStatus: 'ATTENDING', courtFeeShare: 0, shuttleFeeShare: 0,
      drinkFeeShare: 0, otherFeeShare: 0, guestSurcharge: 10000,
      totalCost: 77777, totalAdvanced: 12000, totalPaid: 0, debtAmount: 77777,
      netSettlement: 77777, paymentStatus: 'UNPAID',
    }],
    shuttleUsages: [{
      id: `${id}:usage`, sessionId: id, batchId: 'batch-test', brandName: 'Test',
      ballsUsed, pricePerBall: 10000, totalCost: ballsUsed * 10000,
    }],
    drinks: [], expenses: [], advances: [], createdAt: now, updatedAt: now,
  };
}

async function waitForServer() {
  for (let attempt = 0; attempt < 60; attempt += 1) {
    try {
      const response = await fetch(`${baseUrl}/login`);
      if (response.ok) return;
    } catch {}
    await new Promise((resolve) => setTimeout(resolve, 500));
  }
  throw new Error('Next.js test server did not start');
}

async function post(path, cookie, body) {
  const headers = { 'content-type': 'application/json' };
  if (cookie) headers.cookie = cookie;
  return fetch(`${baseUrl}${path}`, {
    method: 'POST',
    headers,
    body: JSON.stringify(body),
  });
}

try {
  await client.connect();
  connected = true;
  const db = client.db(databaseName);
  const password = await bcrypt.hash('123456', 4);
  await db.collection('users').insertOne({
    id: 'owner-test', name: 'Owner Test', phone: '0900000000', password,
    role: 'OWNER', isActive: true, createdAt: new Date().toISOString(), updatedAt: new Date().toISOString(),
  });
  await db.collection('users').insertOne({
    id: 'member-test', name: 'Member Test', phone: '0900000001', password,
    role: 'MEMBER', isActive: true, createdAt: new Date().toISOString(), updatedAt: new Date().toISOString(),
  });
  await db.collection('shuttle_batches').insertOne({
    id: 'batch-test', brandName: 'Test', batchCode: 'TEST', tubeQuantity: 1,
    ballsPerTube: 12, totalBalls: 12, remainingBalls: 12, pricePerTube: 120000,
    pricePerBall: 10000, purchaseDate: '2026-09-17', isPaidFromTreasury: true, version: 0,
  });
  await db.collection('inventory_movements').insertOne({
    id: 'purchase-batch-test', batchId: 'batch-test', type: 'PURCHASE', quantity: 12,
    unitCost: 10000, createdByUserId: 'owner-test', createdByName: 'Owner Test', createdAt: new Date().toISOString(),
  });
  await db.collection('quarters').insertOne({
    id: 'q-test', name: 'Quý test', status: 'ACTIVE', startingBalance: 0, version: 0,
    settlementVersion: 0, roundingUnit: 1000, cancellationFeePolicy: 'NONE',
    balanceCarryPolicy: 'SETTLE_NOW', defaultGuestSurcharge: 10000, defaultTargetPlayers: 8,
  });
  await db.collection('quarter_members').insertOne({
    id: 'qm-owner-test', quarterId: 'q-test', userId: 'owner-test', userName: 'Owner Test',
    userPhone: '0900000000', fixedCourtFee: 100000, paidAmount: 100000,
    paymentStatus: 'PAID', joinedDate: '2026-01-01', refundAmount: 0, isActive: true,
  });
  await db.collection('sessions').insertMany([
    fixtureSession('session-ok', 4),
    fixtureSession('session-insufficient', 99),
  ]);

  await db.collection('users').createIndex({ phone: 1 }, { unique: true });

  server = spawn('node_modules/.bin/next', ['start', '-p', String(port)], {
    cwd: process.cwd(),
    env: {
      ...process.env,
      MONGO_DB_DATABASE: databaseName,
      ADMIN_PHONE: '0900000009',
      ADMIN_PASSWORD: 'integration-admin-password',
      ADMIN_NAME: 'Admin Test',
    },
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  server.stdout.on('data', (chunk) => { serverOutput += chunk; });
  server.stderr.on('data', (chunk) => { serverOutput += chunk; });
  await waitForServer();

  const login = await fetch(`${baseUrl}/api/auth/login`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ login: '0900000000', password: '123456' }),
  });
  assert.equal(login.status, 200);
  const cookie = login.headers.get('set-cookie')?.split(';')[0];
  assert.ok(cookie, 'Login cookie missing');

  const memberLogin = await fetch(`${baseUrl}/api/auth/login`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ login: '0900000001', password: '123456' }),
  });
  assert.equal(memberLogin.status, 200);
  const memberCookie = memberLogin.headers.get('set-cookie')?.split(';')[0];
  assert.ok(memberCookie, 'Member login cookie missing');

  // Stage 2: authentication, authorization and strict validation.
  assert.equal((await fetch(`${baseUrl}/api/sessions`)).status, 401);
  assert.equal((await fetch(`${baseUrl}/api/shuttle`)).status, 401);
  assert.equal((await fetch(`${baseUrl}/api/vietqr?amount=10000`)).status, 401);
  const protectedPage = await fetch(`${baseUrl}/sessions`, { redirect: 'manual' });
  assert.equal(protectedPage.status, 307);
  assert.match(protectedPage.headers.get('location') || '', /\/login\?next=/);

  const unauthCreate = await post('/api/sessions', undefined, {
    sessionDate: '2026-10-01', startTime: '18:00', endTime: '20:00',
  });
  assert.equal(unauthCreate.status, 401);

  const memberDetail = await fetch(`${baseUrl}/api/sessions/session-ok`, { headers: { cookie: memberCookie } });
  assert.equal(memberDetail.status, 200);
  const sessionParticipant = (await memberDetail.json()).session.participants[0];
  assert.equal(sessionParticipant.userPhone, undefined);
  assert.equal(sessionParticipant.totalPaid, 0);
  assert.equal(sessionParticipant.debtAmount, 0);
  assert.equal((await fetch(`${baseUrl}/api/audit`, { headers: { cookie: memberCookie } })).status, 403);
  assert.equal((await fetch(`${baseUrl}/api/users`, { headers: { cookie: memberCookie } })).status, 403);
  assert.equal((await post('/api/sessions', memberCookie, {
    sessionDate: '2026-10-01', startTime: '18:00', endTime: '20:00',
  })).status, 403);

  const adminLogin = await post('/api/auth/login', undefined, {
    login: '0900000009', password: 'integration-admin-password',
  });
  assert.equal(adminLogin.status, 200);
  const adminCookie = adminLogin.headers.get('set-cookie')?.split(';')[0];
  assert.equal(await db.collection('users').countDocuments({ phone: '0900000009' }), 1);

  const send = (method, path, cookieValue, body) => fetch(`${baseUrl}${path}`, {
    method,
    headers: { 'content-type': 'application/json', cookie: cookieValue },
    body: JSON.stringify(body),
  });
  assert.equal((await send('PUT', '/api/users/member-test/role', cookie, { role: 'OWNER' })).status, 403);
  assert.equal((await post('/api/users', cookie, { name: 'X', phone: '0900000005', role: 'OWNER' })).status, 403);
  const promoted = await send('PUT', '/api/users/member-test/role', adminCookie, { role: 'OWNER' });
  assert.equal(promoted.status, 200, await promoted.text());
  const demoted = await send('PUT', '/api/users/member-test/role', adminCookie, { role: 'USER' });
  assert.equal(demoted.status, 200, await demoted.text());
  const adminId = (await db.collection('users').findOne({ phone: '0900000009' })).id;
  assert.equal((await send('PUT', `/api/users/${adminId}`, adminCookie, { isActive: false })).status, 403);

  const forgedUpdate = await fetch(`${baseUrl}/api/sessions/session-ok`, {
    method: 'PUT',
    headers: { 'content-type': 'application/json', cookie },
    body: JSON.stringify({ status: 'SETTLED', totalExpense: 1 }),
  });
  assert.equal(forgedUpdate.status, 400);
  assert.equal((await forgedUpdate.json()).code, 'VALIDATION_ERROR');
  assert.equal((await db.collection('sessions').findOne({ id: 'session-ok' })).status, 'OPEN');

  const invalidGuest = await post('/api/sessions/session-ok/guests', cookie, { name: 'X', phone: 'abc' });
  assert.equal(invalidGuest.status, 400);

  assert.equal((await post('/api/sessions/session-ok/guests', cookie, { name: 'No Gender' })).status, 400);

  const invalidJson = await fetch(`${baseUrl}/api/sessions`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', cookie },
    body: '{',
  });
  assert.equal(invalidJson.status, 400);
  assert.equal((await invalidJson.json()).code, 'VALIDATION_ERROR');

  const qr = await fetch(`${baseUrl}/api/vietqr?amount=10000&description=Test&bankId=attacker`, {
    headers: { cookie: memberCookie },
  });
  const qrBody = await qr.json();
  assert.equal(qr.status, 200, JSON.stringify(qrBody));
  assert.notEqual(qrBody.bankId, 'attacker');

  const noGender = await post('/api/sessions/session-ok/settle', cookie, { action: 'SETTLE' });
  assert.equal(noGender.status, 409);
  assert.equal((await noGender.json()).code, 'GENDER_REQUIRED');
  await db.collection('sessions').updateMany({ id: { $in: ['session-ok', 'session-insufficient'] } }, {
    $set: {
      'participants.0.gender': 'MALE',
      pricing: { memberMale: 140000, memberFemale: 130000, guestMale: 150000, guestFemale: 135000 },
    },
  });
  const firstSettle = await post('/api/sessions/session-ok/settle', cookie, { action: 'SETTLE' });
  assert.equal(firstSettle.status, 200, await firstSettle.text());
  assert.equal((await db.collection('shuttle_batches').findOne({ id: 'batch-test' })).remainingBalls, 8);
  assert.equal(await db.collection('session_settlements').countDocuments({ sessionId: 'session-ok' }), 1);
  assert.equal(await db.collection('treasury').countDocuments({ sessionId: 'session-ok' }), 0);
  const firstPayment = await db.collection('payments').findOne({ sessionId: 'session-ok' });
  assert.ok(firstPayment);
  assert.equal(firstPayment.expectedAmount, 138000);

  const unauthCannotConfirm = await post(`/api/payments/${encodeURIComponent(firstPayment.id)}`, undefined, {
    action: 'CONFIRM', amount: 1000, method: 'CASH',
  });
  assert.equal(unauthCannotConfirm.status, 401);

  const qrForPayment = await fetch(`${baseUrl}/api/vietqr?paymentId=${encodeURIComponent(firstPayment.id)}&amount=1`, {
    headers: { cookie },
  });
  const qrForPaymentBody = await qrForPayment.json();
  assert.equal(qrForPayment.status, 200, JSON.stringify(qrForPaymentBody));
  assert.equal(qrForPaymentBody.amount, 138000);

  const partialPayment = await post(`/api/payments/${encodeURIComponent(firstPayment.id)}`, cookie, {
    action: 'CONFIRM', amount: 38000, method: 'BANK_TRANSFER', reference: 'PARTIAL-1',
  });
  const partialPaymentBody = await partialPayment.json();
  assert.equal(partialPayment.status, 200, JSON.stringify(partialPaymentBody));
  assert.equal(partialPaymentBody.payment.status, 'PARTIAL');
  const finalPayment = await post(`/api/payments/${encodeURIComponent(firstPayment.id)}`, cookie, {
    action: 'CONFIRM', amount: 100000, method: 'BANK_TRANSFER', reference: 'FINAL-1',
  });
  const finalPaymentBody = await finalPayment.json();
  assert.equal(finalPayment.status, 200, JSON.stringify(finalPaymentBody));
  assert.equal(finalPaymentBody.payment.status, 'PAID');
  const refund = await post(`/api/payments/${encodeURIComponent(firstPayment.id)}`, cookie, {
    action: 'REFUND', amount: 18000, method: 'BANK_TRANSFER', reference: 'REFUND-1',
  });
  const refundBody = await refund.json();
  assert.equal(refund.status, 200, JSON.stringify(refundBody));
  assert.equal(refundBody.payment.status, 'PARTIAL');
  const treasurySummary = await fetch(`${baseUrl}/api/treasury?quarterId=q-test`, { headers: { cookie } });
  assert.equal(treasurySummary.status, 200);
  const treasuryBody = await treasurySummary.json();
  assert.equal(treasuryBody.totalIncome, 138000);
  assert.equal(treasuryBody.totalExpense, 18000);
  assert.equal(treasuryBody.currentFundBalance, 120000);
  assert.equal(treasuryBody.totalReceivable, 18000);

  const adjustment = await post('/api/treasury', cookie, {
    action: 'ADJUSTMENT', quarterId: 'q-test', amount: 10000, direction: 'IN', description: 'Đối chiếu test',
  });
  const adjustmentBody = await adjustment.json();
  assert.equal(adjustment.status, 200, JSON.stringify(adjustmentBody));
  const reversal = await post('/api/treasury', cookie, {
    action: 'REVERSE', entryId: adjustmentBody.entry.id, description: 'Đảo đối chiếu test',
  });
  assert.equal(reversal.status, 200, await reversal.text());
  const afterReversal = await fetch(`${baseUrl}/api/treasury?quarterId=q-test`, { headers: { cookie } });
  assert.equal((await afterReversal.json()).currentFundBalance, 120000);

  const repeatedSettle = await post('/api/sessions/session-ok/settle', cookie, { action: 'SETTLE' });
  assert.equal(repeatedSettle.status, 200, await repeatedSettle.text());
  assert.equal((await db.collection('shuttle_batches').findOne({ id: 'batch-test' })).remainingBalls, 8);
  assert.equal(await db.collection('session_settlements').countDocuments({ sessionId: 'session-ok' }), 1);

  const reopen = await post('/api/sessions/session-ok/settle', cookie, { action: 'REOPEN', notes: 'Integration test' });
  assert.equal(reopen.status, 200, await reopen.text());
  assert.equal((await db.collection('shuttle_batches').findOne({ id: 'batch-test' })).remainingBalls, 12);
  assert.equal((await db.collection('sessions').findOne({ id: 'session-ok' })).status, 'REOPENED');
  assert.equal((await db.collection('payments').findOne({ id: firstPayment.id })).status, 'CANCELLED');
  assert.equal(await db.collection('treasury').countDocuments({ sessionId: 'session-ok' }), 3);

  const secondSettle = await post('/api/sessions/session-ok/settle', cookie, { action: 'SETTLE' });
  assert.equal(secondSettle.status, 200, await secondSettle.text());
  assert.equal((await db.collection('shuttle_batches').findOne({ id: 'batch-test' })).remainingBalls, 8);
  assert.equal(await db.collection('session_settlements').countDocuments({ sessionId: 'session-ok' }), 2);
  assert.equal((await db.collection('payments').findOne({ sessionId: 'session-ok', status: 'PENDING' })).expectedAmount, 18000);

  const insufficient = await post('/api/sessions/session-insufficient/settle', cookie, { action: 'SETTLE' });
  assert.equal(insufficient.status, 409, await insufficient.text());
  assert.equal((await db.collection('sessions').findOne({ id: 'session-insufficient' })).status, 'OPEN');
  assert.equal((await db.collection('shuttle_batches').findOne({ id: 'batch-test' })).remainingBalls, 8);

  // Stage 5: purchases, damage and stocktake are represented by immutable movements.
  const purchase = await post('/api/shuttle', cookie, {
    quarterId: 'q-test', brandName: 'FIFO Test', tubeQuantity: 1, ballsPerTube: 12,
    pricePerTube: 120000, isPaidFromTreasury: true, notes: 'Integration purchase',
  });
  const purchaseBody = await purchase.json();
  assert.equal(purchase.status, 200, JSON.stringify(purchaseBody));
  assert.equal(await db.collection('inventory_movements').countDocuments({ batchId: purchaseBody.batch.id, type: 'PURCHASE' }), 1);
  assert.equal(await db.collection('treasury').countDocuments({ type: 'SHUTTLE_PURCHASE', direction: 'OUT' }), 1);
  const damaged = await fetch(`${baseUrl}/api/shuttle`, {
    method: 'PATCH', headers: { 'content-type': 'application/json', cookie },
    body: JSON.stringify({ action: 'DAMAGED', batchId: purchaseBody.batch.id, quantity: 2, reason: 'Test damaged', version: 0 }),
  });
  assert.equal(damaged.status, 200, await damaged.text());
  const adjusted = await fetch(`${baseUrl}/api/shuttle`, {
    method: 'PATCH', headers: { 'content-type': 'application/json', cookie },
    body: JSON.stringify({ action: 'ADJUSTMENT', batchId: purchaseBody.batch.id, newRemaining: 11, reason: 'Stocktake', version: 1 }),
  });
  assert.equal(adjusted.status, 200, await adjusted.text());
  const stockResponse = await fetch(`${baseUrl}/api/shuttle`, { headers: { cookie } });
  assert.equal((await stockResponse.json()).isReconciled, true);

  // Stage 6: a quarter can settle only after every session is settled or cancelled.
  const cancelOpenSession = await post('/api/sessions/session-insufficient/status', cookie, { status: 'CANCELLED', reason: 'End quarter' });
  assert.equal(cancelOpenSession.status, 200, await cancelOpenSession.text());
  const quarterSettlement = await post('/api/quarters/q-test/settle', cookie, { action: 'SETTLE' });
  const quarterSettlementBody = await quarterSettlement.json();
  assert.equal(quarterSettlement.status, 200, JSON.stringify(quarterSettlementBody));
  assert.equal(quarterSettlementBody.settlement.totalPayable, 100000);
  const quarterPayment = await db.collection('payments').findOne({ quarterSettlementId: quarterSettlementBody.settlement.id });
  assert.equal(quarterPayment.direction, 'PAYABLE');
  const payQuarterRefund = await post(`/api/payments/${encodeURIComponent(quarterPayment.id)}`, cookie, {
    action: 'CONFIRM', amount: 100000, method: 'BANK_TRANSFER',
  });
  assert.equal(payQuarterRefund.status, 200, await payQuarterRefund.text());
  const closeQuarter = await post('/api/quarters/q-test/settle', cookie, { action: 'CLOSE' });
  assert.equal(closeQuarter.status, 200, await closeQuarter.text());
  assert.equal((await db.collection('quarters').findOne({ id: 'q-test' })).status, 'CLOSED');

  const json = async (response, status = 200) => {
    const body = await response.json();
    assert.equal(response.status, status, JSON.stringify(body));
    return body;
  };
  const get = async (path) => json(await fetch(`${baseUrl}${path}`, { headers: { cookie } }));

  const { venue } = await json(await post('/api/venues', cookie, { name: 'Sân A', defaultHourlyRate: 100000 }), 201);
  const { quarter } = await json(await post('/api/quarters', cookie, {
    year: 2030, quarterNumber: 1, copyMembersFromQuarterId: 'q-test',
  }), 201);
  assert.equal(quarter.status, 'ACTIVE');
  await json(await post('/api/quarters', cookie, { year: 2030, quarterNumber: 1 }), 409);
  await json(await post(`/api/quarters/${quarter.id}/schedules`, cookie, {
    venueId: venue.id, dayOfWeek: 2, startTime: '18:00', endTime: '20:00', numberOfCourts: 1,
    courtNumbers: 'Sân 1', targetPlayers: 8, estimatedHourlyPrice: 100000,
  }), 201);
  const listed = async () => {
    const row = (await get('/api/quarters')).quarters.find((item) => item.id === quarter.id);
    const { members, sessionsSummary } = await get(`/api/quarters/${quarter.id}`);
    assert.equal(row.memberCount, members.filter((member) => member.isActive).length);
    assert.equal(row.sessionCount, sessionsSummary.total - (sessionsSummary.byStatus.CANCELLED ?? 0));
    return row;
  };
  const emptyRow = await listed();
  assert.ok(emptyRow.memberCount > 0);
  assert.equal(emptyRow.sessionCount, 0);
  const dryRun = await json(await post(`/api/quarters/${quarter.id}/generate-sessions`, cookie, { dryRun: true }));
  assert.ok(dryRun.success);
  await json(await post(`/api/quarters/${quarter.id}/generate-sessions`, cookie, {}));
  const generated = await db.collection('sessions').countDocuments({ quarterId: quarter.id });
  assert.ok(generated > 0);
  await json(await post(`/api/quarters/${quarter.id}/generate-sessions`, cookie, {}));
  assert.equal(await db.collection('sessions').countDocuments({ quarterId: quarter.id }), generated);
  await get(`/api/quarters/${quarter.id}`);
  await json(await send('DELETE', `/api/venues/${venue.id}`, cookie, {}), 409);

  const { rental } = await json(await post('/api/court-rentals', cookie, {
    quarterId: quarter.id, venueId: venue.id, amount: 500000, isPaidFromTreasury: true,
    periodStart: '2030-01-01', periodEnd: '2030-03-31',
  }), 201);
  const updateRental = (version) => send('PUT', `/api/court-rentals/${rental.id}`, cookie, {
    version, periodStart: '2030-01-01', periodEnd: '2030-02-28', notes: 'Test',
  });
  const { rental: updatedRental } = await json(await updateRental(rental.version));
  assert.equal(updatedRental.amount, 500000);
  await json(await updateRental(rental.version), 409);
  await db.collection('quarters').updateOne({ id: quarter.id }, { $set: { status: 'SETTLED' } });
  await json(await updateRental(updatedRental.version), 409);
  await db.collection('quarters').updateOne({ id: quarter.id }, { $set: { status: 'ACTIVE' } });
  await json(await send('DELETE', `/api/court-rentals/${rental.id}`, cookie, {
    version: updatedRental.version, reason: 'Integration test',
  }));
  assert.equal(await db.collection('treasury').countDocuments({ quarterId: quarter.id, direction: 'IN', type: 'REVERSAL' }), 1);
  const afterCancel = await get(`/api/treasury?quarterId=${quarter.id}`);
  assert.equal(afterCancel.incomeByType.REVERSAL, undefined);
  assert.equal(afterCancel.expenseByType.COURT_EXPENSE, undefined);
  const { expense } = await json(await post('/api/expenses', cookie, {
    quarterId: quarter.id, title: 'Test', amount: 20000, isPaidFromTreasury: false, payerUserId: 'member-test',
  }), 201);
  await get('/api/expenses');
  await get(`/api/payments?userId=member-test&quarterId=${quarter.id}`);
  await json(await send('DELETE', `/api/expenses/${expense.id}`, cookie, {
    version: expense.version, reason: 'Integration test',
  }));
  const { expense: refundedExpense } = await json(await post('/api/expenses', cookie, {
    quarterId: quarter.id, title: 'Test', amount: 1500, isPaidFromTreasury: false, payerUserId: 'member-test',
  }), 201);
  await json(await post(`/api/payments/${encodeURIComponent(refundedExpense.paymentId)}`, cookie, {
    action: 'CONFIRM', amount: 1500, method: 'BANK_TRANSFER',
  }));
  await json(await send('DELETE', `/api/expenses/${refundedExpense.id}`, cookie, {
    version: refundedExpense.version, reason: 'Integration test',
  }), 409);
  const beforeIncome = await get(`/api/treasury?quarterId=${quarter.id}`);
  const { entry: extraIncome } = await json(await post('/api/treasury', cookie, {
    action: 'ADJUSTMENT', quarterId: quarter.id, amount: 70000, direction: 'IN', description: 'Test',
  }));
  assert.equal((await get(`/api/treasury?quarterId=${quarter.id}`)).currentFundBalance, beforeIncome.currentFundBalance + 70000);
  const reverseIncome = () => post('/api/treasury', cookie, {
    action: 'REVERSE', entryId: extraIncome.id, description: 'x'.repeat(1000),
  });
  await json(await reverseIncome());
  await json(await reverseIncome(), 409);
  assert.equal((await get(`/api/treasury?quarterId=${quarter.id}`)).currentFundBalance, beforeIncome.currentFundBalance);

  const session = await db.collection('sessions').findOne({ quarterId: quarter.id });
  const summary = await get(`/api/sessions/${session.id}/summary`);
  assert.equal(summary.isPreview, true);
  await get('/api/members/qm-owner-test');
  await get('/api/drinks?includeInactive=true');
  await get(`/api/shuttle/${purchaseBody.batch.id}`);

  const beforeJoin = session.participants.length;
  const { member: joined } = await json(await post('/api/members', cookie, {
    quarterId: quarter.id, name: 'Joined Test', phone: '0900000007', gender: 'MALE',
  }), 201);
  const withJoined = await db.collection('sessions').findOne({ id: session.id });
  assert.equal(withJoined.participants.length, beforeJoin + 1);
  assert.equal(withJoined.participants.at(-1).gender, 'MALE');
  const attendedOfJoined = async () => (await get(`/api/members?quarterId=${quarter.id}`)).members
    .find((item) => item.id === joined.id).attendedCount;
  assert.equal(withJoined.participants.at(-1).attendanceStatus, 'ATTENDING');
  assert.equal(await attendedOfJoined(), 0);
  await db.collection('sessions').updateOne({ id: session.id }, { $set: { sessionDate: '2020-01-01' } });
  assert.equal(await attendedOfJoined(), 1);
  await db.collection('sessions').updateOne({ id: session.id }, { $set: { sessionDate: session.sessionDate } });
  await json(await send('DELETE', `/api/members/${joined.id}`, cookie, {}));
  assert.equal((await db.collection('sessions').findOne({ id: session.id })).participants.length, beforeJoin);

  const { user: account } = await json(await post('/api/users', cookie, { name: 'Account Test', username: 'accounttest' }), 201);
  const usersBefore = await db.collection('users').countDocuments();
  const join = () => post('/api/members', cookie, {
    quarterId: quarter.id, userId: account.id, fixedCourtFee: 500000, paidAmount: 0,
  });
  const { member: accountMember } = await json(await join(), 201);
  assert.equal(accountMember.userId, account.id);
  assert.equal(accountMember.name, 'Account Test');
  assert.equal(await db.collection('users').countDocuments(), usersBefore);
  assert.equal((await db.collection('sessions').findOne({ id: session.id })).participants.at(-1).userId, account.id);
  await json(await join(), 409);
  await json(await send('PUT', `/api/members/${accountMember.id}`, cookie, { fixedCourtFee: 600000, paidAmount: 0 }));
  await json(await send('DELETE', `/api/members/${accountMember.id}`, cookie, {}));
  await json(await post('/api/members', cookie, { quarterId: quarter.id, userId: 'missing-user' }), 404);

  const ownerParticipant = session.participants.find((item) => item.userId === 'owner-test');
  await json(await send('PUT', `/api/sessions/${session.id}`, cookie, {
    genders: session.participants.map((item) => ({ participantId: item.id, gender: 'FEMALE' })),
  }));
  const { guest } = await json(await post(`/api/sessions/${session.id}/guests`, cookie, {
    name: 'Guest Group', gender: 'MALE', paidByParticipantId: ownerParticipant.id,
  }));
  await json(await send('PUT', `/api/sessions/${session.id}`, cookie, {
    drinks: [{
      id: 'drink-test', sessionId: session.id, drinkName: 'Test', isShared: true, quantity: 2, unitPrice: 15000, totalCost: 0,
      assignedParticipants: [{ participantId: guest.id, participantName: guest.userName, quantity: 1 }],
    }],
    expenses: [{
      id: 'expense-test', sessionId: session.id, category: 'OTHER', title: 'Test', amount: 20000,
      splitParticipantIds: [guest.id, ownerParticipant.id],
    }],
    advances: [{
      id: 'advance-drink', sessionId: session.id, expenseId: 'drink-test', category: 'DRINK', userId: 'owner-test', userName: ownerParticipant.userName,
      amount: 30000, refundStatus: 'UNREFUNDED', refundedAmount: 0, notes: 'Test', createdAt: new Date().toISOString(),
    }],
  }));
  const withCosts = await get(`/api/sessions/${session.id}/summary`);
  const extrasOf = (participantId) => withCosts.groups.flatMap((item) => item.members)
    .find((item) => item.participantId === participantId).extras;
  assert.equal(extrasOf(guest.id), 40000);
  assert.equal(extrasOf(ownerParticipant.id), 10000);
  assert.deepEqual(
    withCosts.onBehalf.costs.map(({ category, amount, notes }) => ({ category, amount, notes })),
    [{ category: 'DRINK', amount: 30000, notes: 'Test' }]
  );
  await json(await post(`/api/sessions/${session.id}/settle`, cookie, { action: 'SETTLE' }));
  const settled = await get(`/api/sessions/${session.id}/summary`);
  assert.equal(settled.isPreview, false);
  assert.ok(settled.totals.difference >= 0);
  const group = settled.groups.find((item) => item.payerParticipantId === ownerParticipant.id);
  assert.ok(group.members.some((item) => item.participantId === guest.id));
  const groupQr = await get(`/api/vietqr?sessionId=${session.id}&payerParticipantId=${ownerParticipant.id}`);
  assert.equal(groupQr.amount, group.outstandingAmount);
  const collect = () => fetch(`${baseUrl}/api/sessions/${session.id}/collect`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', cookie, 'x-request-id': 'collect-once' },
    body: JSON.stringify({ payments: group.payments, method: 'CASH' }),
  });
  assert.equal((await json(await collect())).idempotent, false);
  assert.equal((await json(await collect())).idempotent, true);
  const paidSummary = await get(`/api/sessions/${session.id}/summary`);
  assert.equal(paidSummary.groups.find((item) => item.payerParticipantId === ownerParticipant.id).status, 'PAID');
  const income = (await db.collection('treasury').find({ sessionId: session.id, direction: 'IN' }).toArray())
    .reduce((sum, item) => sum + item.amount, 0);
  assert.equal(income, group.outstandingAmount);
  await json(await post(`/api/sessions/${session.id}/settle`, cookie, { action: 'REOPEN', notes: 'Integration test' }));
  await json(await post(`/api/sessions/${session.id}/status`, cookie, { status: 'CANCELLED', reason: 'Integration test' }));
  const owedBack = await db.collection('payments').find({ id: { $regex: `^cancel:${session.id}:` } }).toArray();
  assert.equal(owedBack.reduce((sum, item) => sum + item.expectedAmount, 0), income + 30000);

  await json(await post('/api/auth/password', memberCookie, {
    currentPassword: 'wrong', newPassword: 'integration-new-password',
  }), 400);
  const changePassword = await post('/api/auth/password', memberCookie, {
    currentPassword: '123456', newPassword: 'integration-new-password',
  });
  assert.equal(changePassword.status, 200, await changePassword.text());
  const freshCookie = changePassword.headers.get('set-cookie')?.split(';')[0];
  assert.equal((await fetch(`${baseUrl}/api/sessions`, { headers: { cookie: memberCookie } })).status, 401);
  assert.equal((await fetch(`${baseUrl}/api/sessions`, { headers: { cookie: freshCookie } })).status, 200);
  const tryLogin = (password) => post('/api/auth/login', undefined, { login: '0900000001', password });
  for (let attempt = 0; attempt < 10; attempt += 1) assert.equal((await tryLogin('wrong')).status, 401);
  assert.equal((await tryLogin('integration-new-password')).status, 429);

  const createAccount = async (name, phone, role) => {
    const response = await post('/api/users', adminCookie, { name, phone, role });
    assert.equal(response.status, 201);
    return (await response.json()).user.id;
  };
  const otherOwnerId = await createAccount('Reset Owner Test', '0900000031', 'OWNER');
  const resetUserId = await createAccount('Reset User Test', '0900000032', 'USER');
  const resetPassword = (id, cookieValue) => post(`/api/users/${id}/reset-password`, cookieValue);
  for (const id of ['owner-test', otherOwnerId, adminId]) {
    assert.equal((await resetPassword(id, cookie)).status, 403);
  }
  const resetLogin = (value) => post('/api/auth/login', undefined, { login: '0900000032', password: value });
  const beforeChange = (await resetLogin('123456')).headers.get('set-cookie')?.split(';')[0];
  const changed = await post('/api/auth/password', beforeChange, {
    currentPassword: '123456', newPassword: 'integration-reset-password',
  });
  assert.equal(changed.status, 200);
  const staleCookie = changed.headers.get('set-cookie')?.split(';')[0];
  assert.equal((await resetPassword(resetUserId, staleCookie)).status, 403);
  for (let attempt = 0; attempt < 10; attempt += 1) assert.equal((await resetLogin('wrong')).status, 401);
  assert.equal((await resetLogin('integration-reset-password')).status, 429);
  await new Promise((resolve) => setTimeout(resolve, 1100));
  const reset = await resetPassword(resetUserId, cookie);
  assert.equal(reset.status, 200);
  assert.deepEqual(await reset.json(), { success: true });
  assert.equal((await fetch(`${baseUrl}/api/sessions`, { headers: { cookie: staleCookie } })).status, 401);
  assert.equal((await resetLogin('integration-reset-password')).status, 401);
  assert.equal((await resetLogin('123456')).status, 200);
  const resetAudit = await db.collection('audit_logs').findOne({ action: 'RESET_PASSWORD', entityId: resetUserId });
  assert.equal(resetAudit.newData, undefined);
  assert.equal(resetAudit.oldData, undefined);

  const createUser = (body, cookieValue = cookie) => post('/api/users', cookieValue, body);
  const named = await createUser({ name: 'Username Test', username: ' HoaiTTT ', email: 'HoaiTTT@example.com' });
  assert.equal(named.status, 201);
  const namedUser = (await named.json()).user;
  assert.deepEqual(
    [namedUser.username, namedUser.email, namedUser.phone, namedUser.role], ['hoaittt', 'hoaittt@example.com', '', 'USER']
  );
  const second = await createUser({ name: 'Username Test 2', username: 'second.user' });
  assert.equal(second.status, 201);
  const secondId = (await second.json()).user.id;
  const signIn = (login, password = '123456') => post('/api/auth/login', undefined, { login, password });
  for (const login of ['hoaittt', 'HOAITTT', 'hoaittt@example.com']) assert.equal((await signIn(login)).status, 200);
  assert.equal((await signIn('')).status, 400);
  assert.equal((await signIn('nobody')).status, 401);
  for (const [body, status] of [
    [{ name: 'X' }, 400],
    [{ name: 'X', username: '1abc' }, 400],
    [{ name: 'X', username: 'hoài' }, 400],
    [{ name: 'X', username: 'Hoaittt' }, 409],
    [{ name: 'X', username: 'other', email: 'hoaittt@example.com' }, 409],
    [{ name: 'X', username: 'other', phone: '0900000032' }, 409],
  ]) assert.equal((await createUser(body)).status, status, JSON.stringify(body));
  assert.equal((await send('PUT', `/api/users/${secondId}`, cookie, { username: 'hoaittt' })).status, 409);
  assert.equal((await send('PUT', `/api/users/${secondId}`, cookie, { username: '' })).status, 400);
  assert.equal((await send('PUT', `/api/users/${secondId}`, cookie, { phone: '0900000033', username: '' })).status, 200);
  assert.equal((await signIn('second.user')).status, 401);
  assert.equal((await signIn('0900000033')).status, 200);
  for (let attempt = 0; attempt < 10; attempt += 1) {
    assert.equal((await signIn(attempt % 2 ? 'hoaittt' : 'hoaittt@example.com', 'wrong')).status, 401);
  }
  for (const login of ['hoaittt', 'hoaittt@example.com']) assert.equal((await signIn(login)).status, 429);
  const userIndexes = (await db.collection('users').indexes()).map((index) => index.name);
  assert.ok(userIndexes.includes('phone_present') && !userIndexes.includes('phone_1'));
  await db.collection('users').deleteMany({ id: { $in: [namedUser.id, secondId] } });

  const audit = await fetch(`${baseUrl}/api/audit`, { headers: { cookie } });
  assert.equal(audit.status, 200);
  assert.ok((await audit.json()).logs.every((log) => log.requestId));

  const paged = async (path, cookieValue) => json(await fetch(`${baseUrl}${path}`, { headers: { cookie: cookieValue } }));
  const walk = async (path, key, cookieValue, pageSize = 2) => {
    const items = [];
    let page = 1;
    let body;
    do {
      body = await paged(`${path}&page=${page}&pageSize=${pageSize}`, cookieValue);
      assert.equal(body.pagination.page, page);
      items.push(...body[key]);
      page += 1;
    } while (page <= body.pagination.pageCount);
    assert.equal(new Set(items.map((item) => item.id)).size, items.length);
    assert.equal(items.length, body.pagination.total);
    return { items, body };
  };
  const sortedIds = (items) => items.map((item) => item.id).sort();
  const newestFirst = (items) => items.every((item, index) => index === 0 || items[index - 1].createdAt >= item.createdAt);
  const viewers = [cookie, freshCookie];
  const listQueries = [
    '', 'direction=RECEIVABLE', 'direction=PAYABLE', 'direction=IN', 'direction=OUT',
    'onBehalf=PAID_FOR_OTHERS', 'onBehalf=COLLECTED_FOR_FUND',
  ];

  for (const viewer of viewers) {
    for (const query of [...listQueries, 'active=true']) {
      const { items, body } = await walk(`/api/payments?${query}`, 'payments', viewer);
      let { payments: expected } = await paged(`/api/payments?${query}`, viewer);
      if (query === 'active=true') expected = expected.filter((item) => item.status !== 'CANCELLED');
      assert.deepEqual(sortedIds(items), sortedIds(expected), query);
      assert.ok(newestFirst(items));
      const direction = new URLSearchParams(query).get('direction');
      if (!direction) assert.equal(body.counts.ALL, body.pagination.total);
      else if (direction in body.counts) assert.equal(body.counts[direction], body.pagination.total);
      assert.equal(body.counts.RECEIVABLE + body.counts.PAYABLE, body.counts.ALL);
      if (viewer === freshCookie) {
        assert.ok(items.every((item) => item.payerId === 'member-test' || item.paidById === 'member-test'));
      }
    }
    for (const quarterId of ['q-test', quarter.id]) {
      for (const query of listQueries) {
        const { items } = await walk(`/api/treasury/entries?quarterId=${quarterId}&${query}`, 'entries', viewer);
        const { recentLogs } = await paged(`/api/treasury?quarterId=${quarterId}&${query}`, viewer);
        assert.ok(recentLogs.length < 100);
        assert.deepEqual(sortedIds(items), sortedIds(recentLogs), `${quarterId} ${query}`);
        assert.ok(newestFirst(items));
      }
    }
  }
  const { items: quarterEntries } = await walk(`/api/treasury/entries?quarterId=${quarter.id}`, 'entries', cookie);
  assert.equal(quarterEntries.find((item) => item.id === extraIncome.id).isReversed, true);
  assert.ok(quarterEntries.filter((item) => item.type === 'REVERSAL').every((item) => !item.isReversed));

  const auditTotal = await db.collection('audit_logs').countDocuments();
  const { items: auditLogs } = await walk('/api/audit?', 'logs', cookie, 20);
  assert.equal(auditLogs.length, auditTotal);
  assert.ok(newestFirst(auditLogs));
  const newestLog = await db.collection('audit_logs').find().sort({ createdAt: -1 }).limit(1).next();
  assert.equal(auditLogs[0].createdAt, newestLog.createdAt);

  const movementTotal = await db.collection('inventory_movements').countDocuments();
  for (const viewer of viewers) {
    const { items } = await walk('/api/shuttle/movements?', 'movements', viewer);
    assert.equal(items.length, movementTotal);
    assert.ok(newestFirst(items));
    assert.ok(items.every((item) => item.brandName && item.batchCode));
    if (viewer === freshCookie) assert.ok(items.every((item) => !item.createdByUserId && !item.createdByName));
    const stock = await paged('/api/shuttle', viewer);
    assert.equal(stock.movements, undefined);
    const allMovements = await db.collection('inventory_movements').find().toArray();
    assert.equal(stock.movementStock, allMovements.reduce((sum, item) => sum + item.quantity, 0));
  }

  for (const viewer of viewers) {
    const { sessions: allSessions } = await paged('/api/sessions', viewer);
    const { items: ordered } = await walk('/api/sessions?', 'sessions', viewer);
    const today = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Ho_Chi_Minh' }).format(new Date());
    const startsAt = (item) => `${item.sessionDate} ${item.startTime}`;
    const isUpcoming = (item) => item.sessionDate >= today && !item.isSettled && item.status !== 'CANCELLED';
    const upcoming = allSessions.filter(isUpcoming).map(startsAt).sort();
    const others = allSessions.filter((item) => !isUpcoming(item)).map(startsAt).sort().reverse();
    assert.ok(upcoming.length > 1 && others.length > 0);
    assert.deepEqual(ordered.map(startsAt), [...upcoming, ...others]);
    assert.ok(ordered.every((item) => item.upcomingAt === undefined && item._id === undefined));
    for (const status of ['OPEN', 'SETTLED']) {
      const { items, body } = await walk(`/api/sessions?status=${status}`, 'sessions', viewer);
      const expected = allSessions.filter((item) => (item.isSettled === true) === (status === 'SETTLED'));
      assert.deepEqual(sortedIds(items), sortedIds(expected), status);
      assert.equal(body.counts[status], body.pagination.total);
      assert.equal(body.counts.ALL, allSessions.length);
    }
    const target = allSessions[0];
    const [year, month, day] = target.sessionDate.split('-');
    const { items: byDate } = await walk(`/api/sessions?q=${encodeURIComponent(`${day}/${month}/${year}`)}`, 'sessions', viewer);
    assert.deepEqual(sortedIds(byDate), sortedIds(allSessions.filter((item) => item.sessionDate === target.sessionDate)));
    const { items: byRegex } = await walk(`/api/sessions?q=${encodeURIComponent('.*')}`, 'sessions', viewer);
    assert.equal(byRegex.length, 0);
    await paged(`/api/sessions?page=1&q=${encodeURIComponent('(')}`, viewer);
    if (viewer === freshCookie) {
      const { items } = await walk('/api/sessions?', 'sessions', viewer);
      assert.ok(items.every((item) => item.participants
        .every((participant) => participant.userId === 'member-test' || participant.userPhone === undefined)));
    }
  }

  const pagedPaths = [
    '/api/payments?', `/api/treasury/entries?quarterId=${quarter.id}&`, '/api/sessions?', '/api/audit?', '/api/shuttle/movements?',
  ];
  for (const path of pagedPaths) {
    for (const query of ['page=0', 'page=1&pageSize=1000']) {
      assert.equal((await fetch(`${baseUrl}${path}${query}`, { headers: { cookie } })).status, 400, `${path}${query}`);
    }
    const last = await paged(`${path}page=9999&pageSize=2`, cookie);
    assert.equal(last.pagination.page, last.pagination.pageCount);
    assert.equal((await fetch(`${baseUrl}${path}page=1`)).status, 401, path);
  }
  assert.equal((await fetch(`${baseUrl}/api/audit?page=1`, { headers: { cookie: freshCookie } })).status, 403);

  const auditPath = (id) => `${baseUrl}/api/audit/${encodeURIComponent(id)}`;
  const { log } = await json(await fetch(auditPath(auditLogs[0].id), { headers: { cookie } }));
  assert.deepEqual(log, auditLogs[0]);
  assert.equal((await fetch(auditPath('missing'), { headers: { cookie } })).status, 404);
  assert.equal((await fetch(auditPath(auditLogs[0].id), { headers: { cookie: freshCookie } })).status, 403);

  for (const viewer of [cookie, freshCookie]) {
    assert.equal((await fetch(`${baseUrl}/members`, { headers: { cookie: viewer }, redirect: 'manual' })).status, 200);
  }
  assert.equal((await fetch(`${baseUrl}/api/users`, { headers: { cookie: freshCookie } })).status, 403);

  await db.collection('quarters').deleteMany({});
  for (const viewer of viewers) {
    for (const path of ['/api/members', '/api/treasury', '/api/quarters', '/api/sessions?page=1', '/api/payments?page=1', '/api/shuttle']) {
      await paged(path, viewer);
    }
    const { members, quarterId, currentUserId } = await paged('/api/members', viewer);
    const active = await db.collection('users').find({ isActive: true }).toArray();
    assert.deepEqual(members.map((member) => member.userId).sort(), active.map((user) => user.id).sort());
    assert.equal(members.filter((member) => member.isMe).length, 1);
    assert.equal(members.every((member) => member.password === undefined), true);
    assert.equal(
      members.every((member) => viewer !== freshCookie || member.userId === currentUserId || (member.phone === '' && !member.bankAccount && !member.gender)),
      true
    );
    assert.equal(quarterId, undefined);
  }
  await json(await post('/api/members', cookie, {
    name: 'No Quarter', phone: '0900000098', gender: 'MALE', fixedCourtFee: 0, paidAmount: 0,
  }), 404);
  assert.equal(await db.collection('users').countDocuments({ phone: '0900000098' }), 0);
  assert.equal(await db.collection('quarters').countDocuments(), 0);

  console.log('Stage 1-7 integration tests passed');
} catch (error) {
  if (server) console.error(serverOutput);
  throw error;
} finally {
  if (server) {
    if (server.exitCode === null) {
      server.kill('SIGTERM');
      await new Promise((resolve) => server.once('exit', resolve));
    }
  }
  if (connected) {
    await client.db(databaseName).dropDatabase();
  }
  await client.close();
}
