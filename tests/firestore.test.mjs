import test, {before, after} from 'node:test';
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {once} from 'node:events';
import {homedir} from 'node:os';
import {join} from 'node:path';
import {createServer} from 'node:net';
import {access} from 'node:fs/promises';
import {initializeApp, deleteApp} from 'firebase/app';
import {getFirestore, connectFirestoreEmulator, collection, doc, getDoc, getDocs, setDoc, deleteDoc, writeBatch, serverTimestamp} from 'firebase/firestore/lite';
import {saveGuestbook} from '../server/guestbook.mjs';

const projectId = 'demo-wedding';
const apps = [];
let emulator, exited, publicDb, guest, other, admin, writer;
const denied = operation => assert.rejects(operation, {code:'permission-denied'});

before(async () => {
  const jar = process.env.FIRESTORE_EMULATOR_JAR ||
    join(homedir(), '.cache/firebase/emulators/cloud-firestore-emulator-v1.19.8.jar');
  await access(jar);
  const probe = createServer().listen(0, '127.0.0.1');
  await once(probe, 'listening');
  const port = probe.address().port;
  await new Promise(resolve => probe.close(resolve));
  emulator = spawn('java', ['-jar', jar, '--host','127.0.0.1','--port',String(port),
    '--rules','firestore.rules','--project_id',projectId,'--single_project_mode'], {stdio:['ignore','pipe','pipe']});
  exited = once(emulator,'exit');
  let timer;
  const ready = new Promise((resolve, reject) => {
    timer = setTimeout(() => reject(new Error('에뮬레이터 시작 시간 초과')), 30000);
    for (const stream of [emulator.stdout, emulator.stderr]) stream.on('data', chunk => {
      if (chunk.toString().includes('Dev App Server is now running')) resolve();
    });
    emulator.once('exit', () => reject(new Error('에뮬레이터 시작 실패')));
    emulator.once('error', reject);
  });
  try { await ready; } finally { clearTimeout(timer); }
  const base = 'http://127.0.0.1:'+port+'/v1/projects/'+projectId+'/databases/(default)/documents/';
  for (const uid of ['admin','writer']) {
    const res = await fetch(base+'access/'+uid, {method:'PATCH',headers:{Authorization:'Bearer owner','Content-Type':'application/json'},
      body:JSON.stringify({fields:{uid:{stringValue:uid}}})});
    assert.equal(res.status,200);
  }
  function client(uid) {
    const app = initializeApp({projectId}, uid || 'public');
    apps.push(app);
    const db = getFirestore(app);
    connectFirestoreEmulator(db,'127.0.0.1',port, uid ? {mockUserToken:{sub:uid}} : {});
    return db;
  }
  [publicDb,guest,other,admin,writer] = [null,'guest','other','admin','writer'].map(client);
});
after(async () => {
  try { await Promise.all(apps.map(deleteApp)); }
  finally {
    if (emulator && emulator.exitCode === null) { emulator.kill(); await exited; }
  }
});

test('하객 응답은 소유자만 제출 및 재제출하고 관리자만 조회한다', async () => {
  const data = {owner:'guest',guest:'신랑',guest_name:'sample',guest_phone:'0000',visited:true,
    adult_count:1,child_count:0,timestamp:serverTimestamp()};
  await setDoc(doc(guest,'rsvp','sample'), data);
  await setDoc(doc(guest,'rsvp','sample'), {...data,visited:false});
  for (const db of [publicDb,guest,other,writer]) {
    await denied(getDoc(doc(db,'rsvp','sample')));
    await denied(getDocs(collection(db,'rsvp')));
  }
  await denied(setDoc(doc(other,'rsvp','sample'), {...data,owner:'other'}));
  await denied(setDoc(doc(guest,'rsvp','bad'), {...data,guest_phone:'x'}));
  assert.equal((await getDocs(collection(admin,'rsvp'))).size,1);
  assert.equal((await getDoc(doc(admin,'rsvp','sample'))).data().visited,false);
  await deleteDoc(doc(admin,'rsvp','sample'));
});
test('옛 방명록과 관리자 비밀번호 및 권한 문서는 공개되지 않는다', async () => {
  for (const path of ['guestbook/old','bodmin/admin','access/admin','guestbookSecrets/old']) {
    for (const db of [publicDb, guest]) await denied(getDoc(doc(db,path)));
  }
  await denied(setDoc(doc(guest,'access','admin'),{uid:'guest'}));
  assert.equal((await getDoc(doc(admin,'access','admin'))).data().uid,'admin');
});
test('방명록 작성, 공개 조회, PIN 수정, 잠금 및 관리자 삭제', async () => {
  const data = {name:'sample',message:'first',password:'0000'};
  assert.equal(await saveGuestbook(writer,'POST',data),201);
  const [entry] = (await getDocs(collection(publicDb,'guestbookPublic'))).docs;
  assert.deepEqual(Object.keys(entry.data()).sort(),['createdAt','message','name']);
  const secret = doc(writer,'guestbookSecrets',entry.id);
  assert.deepEqual(Object.keys((await getDoc(secret)).data()).sort(), ['hash','salt']);
  const patch = {...data, id:entry.id, message:'updated'};
  assert.equal(await saveGuestbook(writer,'PATCH',{...patch,password:'0001'}),403);
  assert.equal((await getDoc(entry.ref)).data().message,'first');
  assert.equal(await saveGuestbook(writer,'PATCH',patch),200);
  assert.equal((await getDoc(entry.ref)).data().message,'updated');
  for (let i=0; i<5; i++) assert.equal(await saveGuestbook(writer,'PATCH',{...patch,password:'0001'}),403);
  assert.equal(await saveGuestbook(writer,'PATCH',patch),429);
  await denied(setDoc(entry.ref,entry.data()));
  await denied(setDoc(doc(writer,'guestbookPublic',entry.id), {...entry.data(),password:'0000'}));
  const batch = writeBatch(admin);
  batch.delete(doc(admin,'guestbookPublic',entry.id));
  batch.delete(doc(admin,'guestbookSecrets',entry.id));
  await batch.commit();
  assert.equal((await getDoc(entry.ref)).exists(),false);
  assert.equal((await getDoc(secret)).exists(),false);
});
