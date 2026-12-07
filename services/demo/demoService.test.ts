import assert from 'node:assert/strict';
import test from 'node:test';
import { estimateLuandaRide } from '../../constants/luandaCorridors';
import {
  DEMO_OTP_CODE,
  demoAcceptTripRequest,
  demoApproveDriver,
  demoCompleteTrip,
  demoCreateTrip,
  demoFetchAvailableTrips,
  demoFetchPaidEarnings,
  demoLoginUser,
  demoMarkBoarded,
  demoMarkPaymentPaid,
  demoOpenBoarding,
  demoRegisterUser,
  demoRequestPasswordReset,
  demoRequestSharedTrip,
  demoSetDriverAvailability,
  demoSetTripEnRoute,
  demoStartTrip,
  demoUpdateRecoveredPassword,
  demoVerifyEmailCode,
  resetDemoState,
} from './demoService';

test('Luanda corridor fare calculator computes KambaGo 50 Kz step per seat fares', () => {
  const estimate = estimateLuandaRide('talatona', 'mutamba', 2, 'partilhada');
  assert.equal(estimate.totalVehicleFareKz, 3000);
  assert.equal(estimate.pricePerSeatKz, 750);
  assert.equal(estimate.estimatedTotalForSeatsKz, 1500);
  assert.equal(estimate.matchedCorridorCode, 'TLT-MTB');
});

test('demo register + verify email activates passenger and keeps driver pending until admin approval', () => {
  resetDemoState();

  const passReg = demoRegisterUser({
    fullName: 'Ana Paulo',
    phone: '+244923888111',
    email: 'ana@kambago.ao',
    password: 'Password123',
    role: 'passenger',
    acceptedLegalTerms: true,
  });
  assert.equal(passReg.ok, true);

  const badCode = demoVerifyEmailCode({ email: 'ana@kambago.ao', code: '000000' });
  assert.equal(badCode.ok, false);

  const passVerify = demoVerifyEmailCode({ email: 'ana@kambago.ao', code: DEMO_OTP_CODE });
  assert.equal(passVerify.ok, true);
  assert.equal(passVerify.data?.accountStatus, 'ativa');

  const drvReg = demoRegisterUser({
    fullName: 'Mateus Silva',
    phone: '+244923888222',
    email: 'mateus@kambago.ao',
    password: 'Password123',
    role: 'driver',
    acceptedLegalTerms: true,
  });
  assert.equal(drvReg.ok, true);

  const drvVerify = demoVerifyEmailCode({ email: 'mateus@kambago.ao', code: DEMO_OTP_CODE });
  assert.equal(drvVerify.ok, true);
  assert.equal(drvVerify.data?.accountStatus, 'pendente');

  const blockedOnline = demoSetDriverAvailability(true);
  assert.equal(blockedOnline.ok, false);

  const adminApprove = demoApproveDriver(drvVerify.data!.id);
  assert.equal(adminApprove.ok, true);

  const loginApproved = demoLoginUser({ email: 'mateus@kambago.ao', password: 'Password123' });
  assert.equal(loginApproved.ok, true);
  assert.equal(loginApproved.data?.accountStatus, 'ativa');
});

test('demo password reset updates password and allows subsequent login', () => {
  resetDemoState();
  const req = demoRequestPasswordReset('passageiro@kambago.ao');
  assert.equal(req.ok, true);
  assert.ok(req.data?.resetUrl.includes('/reset-password'));

  const updated = demoUpdateRecoveredPassword('passageiro@kambago.ao', 'NovaSenha456');
  assert.equal(updated.ok, true);

  const oldLogin = demoLoginUser({ email: 'passageiro@kambago.ao', password: 'Password123' });
  assert.equal(oldLogin.ok, false);

  const newLogin = demoLoginUser({ email: 'passageiro@kambago.ao', password: 'NovaSenha456' });
  assert.equal(newLogin.ok, true);
});

test('demo trip full lifecycle updates seats and driver paid earnings', () => {
  resetDemoState();
  demoLoginUser({ email: 'motorista@kambago.ao', password: 'Password123' });
  const dep = new Date(Date.now() + 2 * 3600 * 1000).toISOString();
  const created = demoCreateTrip('corridor-zango-mutamba', dep, 4000, 4);
  assert.equal(created.ok, true);

  const found = demoFetchAvailableTrips({
    routeId: 'corridor-zango-mutamba',
    departureFrom: new Date(Date.now()).toISOString(),
    departureTo: new Date(Date.now() + 10 * 3600 * 1000).toISOString(),
  });
  assert.ok(found.trips.length >= 1);
  const tripId = found.trips[0].id;

  const passLogin = demoLoginUser({ email: 'passageiro@kambago.ao', password: 'Password123' });
  assert.equal(passLogin.ok, true);
  const reqRes = demoRequestSharedTrip(tripId, 'Mutamba', 2);
  assert.equal(reqRes.ok, true);

  demoLoginUser({ email: 'motorista@kambago.ao', password: 'Password123' });
  const beforeEarnings = demoFetchPaidEarnings().earnings.totalKz;
  const latestPendingReq = demoFetchAvailableTrips({
    routeId: 'corridor-zango-mutamba',
    departureFrom: new Date(Date.now()).toISOString(),
    departureTo: new Date(Date.now() + 10 * 3600 * 1000).toISOString(),
  });
  assert.ok(latestPendingReq.ok);

  // Accept, en route, boarding, mark boarded, start, complete
  const myReqs = require('./demoService').demoFetchMyTripRequests().requests;
  const targetReq = myReqs.find((r: { trip_id: string; status: string }) => r.trip_id === tripId && r.status === 'pendente');
  assert.ok(targetReq);
  assert.equal(demoAcceptTripRequest(targetReq.id).ok, true);
  assert.equal(demoSetTripEnRoute(tripId).ok, true);
  assert.equal(demoOpenBoarding(tripId).ok, true);
  assert.equal(demoMarkBoarded(tripId, passLogin.data!.id).ok, true);
  assert.equal(demoStartTrip(tripId).ok, true);
  assert.equal(demoCompleteTrip(tripId).ok, true);

  const pendingPayments = require('./demoService').demoFetchPendingDriverPayments().payments;
  const newPayment = pendingPayments.find((p: { trip_id: string }) => p.trip_id === tripId);
  assert.ok(newPayment);
  assert.equal(demoMarkPaymentPaid(newPayment.id).ok, true);

  const afterEarnings = demoFetchPaidEarnings().earnings.totalKz;
  assert.equal(afterEarnings, beforeEarnings + 2000);
});
