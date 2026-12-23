import assert from 'node:assert/strict';
import {career,CAREER_KEY,fit,beginSortie,isTemporary} from '../public/career.js';
import {recordKey,missionRecords,newMission,saveMission,localOnly} from '../public/missions.js';
import {saveRun} from '../public/sprint.js';
import {hasPendingSaves,flushPendingSaves} from '../public/save-store.js';

const disk=new Map();
let readBlocked=false,writeBlocked=false,backupBlocked=false;
globalThis.localStorage={
 getItem(key){
   if(readBlocked)throw Error('Storage access denied');
   return disk.get(key)??null
 },
 setItem(key,value){
   if(writeBlocked||backupBlocked&&key.endsWith('.backup'))throw Error('Quota exceeded');
   disk.set(key,value)
 }
};
const decode=key=>JSON.parse(disk.get(key));
const spec={hp:1200,speed:10,interval:.1,slash:5,reload:6,moves:['J','E','Q','R']};
const clear=(id=0)=>beginSortie(spec,id,0,null,0).clear(1,false);
function win(api,zone,time,hp,kills=0){
 const job=newMission(zone);
 job.elapsed=time;job.win=true;
 return api(job,1,hp,100,kills)
}

// Original workshop shape (V37), special records (V38) and timed scores.
// V39 and V40 use the same keys. Reading them must not trigger a migration.
const original={credits:300,owned:[true,true,true,false],frames:[
 {xp:100,weapon:1,part:2},{xp:75,weapon:0,part:1},
 {xp:0,weapon:0,part:0},{xp:0,weapon:1,part:0}
]};
const prior={'1-0':{stars:2,best:24.5,clears:7},'2-7':{stars:1,best:57,clears:2},
 '1-5':{stars:2,best:3,clears:2}};
const sprint='rift-sprint-v1-lyra-1';
disk.set(CAREER_KEY,JSON.stringify(original));disk.set(recordKey,JSON.stringify(prior));
disk.set(sprint,JSON.stringify({score:2300,kills:8}));
assert.deepEqual(career(),original);
assert.deepEqual(missionRecords(1)[0],prior['1-0']);
assert.deepEqual(saveRun('lyra',1,3000,5).best,{score:2300,kills:8});
assert.equal(disk.size,3);assert.equal(hasPendingSaves(),false);

// A transient failure must not disable all later saves. Exercise a second
// tab advancing the same character and purchasing the same unlock meanwhile.
const second=await import('../public/career.js?tab2');
const secondBoard=await import('../public/missions.js?tab2');
const secondSprint=await import('../public/sprint.js?tab2');
writeBlocked=true;
assert.equal(clear().saved,false);assert.ok(fit(0,0,3,true));
assert.equal(career().credits,140);
assert.equal(win(saveMission,0,17,80).saved,false);
assert.equal(win(saveMission,5,35,90,6).saved,false);
assert.equal(saveRun('lyra',1,1200,9).saved,false);
assert.ok(hasPendingSaves()&&isTemporary()&&localOnly());
assert.equal(flushPendingSaves(),false);
assert.deepEqual(decode(CAREER_KEY),original);assert.deepEqual(decode(recordKey),prior);
assert.equal(missionRecords(1)[0].clears,8);
assert.equal(saveRun('lyra',1,100,1).best.kills,9);
writeBlocked=false;
assert.ok(second.fit(2,1,3,true));
assert.ok(second.beginSortie(spec,0,0,null,0).clear(1,false).saved);
assert.equal(win(secondBoard.saveMission,0,13,30).saved,true);
assert.equal(win(secondBoard.saveMission,5,35,20,5).saved,true);
assert.equal(secondSprint.saveRun('lyra',1,1100,10).saved,true);
assert.ok(flushPendingSaves()&&flushPendingSaves());
assert.equal(hasPendingSaves(),false);
assert.ok(!localOnly()&&!isTemporary());
assert.equal(career().credits,160); // 300 + 20 + 20 - one shared 180 CR module
assert.deepEqual(career().frames[0],{xp:150,weapon:0,part:3});
assert.deepEqual(career().frames[2],{xp:0,weapon:1,part:3});
assert.deepEqual(missionRecords(1)[0],{stars:3,best:13,clears:9});
assert.deepEqual(missionRecords(1)[5],{stars:3,best:6,clears:4});
assert.deepEqual(missionRecords(2)[7],prior['2-7']);
assert.deepEqual(decode(sprint),{score:1100,kills:10});

// Re-open after damaged primary JSON, recover each last committed copy.
const recovered=decode(CAREER_KEY),board=decode(recordKey);
for(const key of [CAREER_KEY,recordKey,sprint])disk.set(key,'{"oops":');
const reopened=await import('../public/career.js?reopened');
const reopenedBoard=await import('../public/missions.js?reopened');
const reopenedSprint=await import('../public/sprint.js?reopened');
assert.deepEqual(reopened.career(),recovered);
assert.deepEqual(reopenedBoard.missionRecords(1)[0],board['1-0']);
assert.deepEqual(reopenedSprint.saveRun('lyra',1,5,1).best,{score:1100,kills:10});
assert.ok(reopened.fit(1,1,2));
assert.deepEqual(decode(CAREER_KEY).frames[0],recovered.frames[0]);
assert.ok(win(reopenedBoard.saveMission,0,19,20).saved);
assert.equal(decode(recordKey)['1-0'].clears,10);

// If reads are denied at startup, do not overwrite unseen progress even
// when writes still work. The next successful read merges only earned XP.
const fresh=await import('../public/career.js?denied');
const safe=decode(CAREER_KEY);
readBlocked=true;
assert.equal(fresh.beginSortie(spec,0,0,null,0).clear(1,false).saved,false);
assert.deepEqual(decode(CAREER_KEY),safe);assert.ok(hasPendingSaves());
readBlocked=false;
assert.equal(fresh.career().frames[0].xp,safe.frames[0].xp+25);
assert.equal(fresh.career().credits,safe.credits+20);
assert.deepEqual(fresh.career().frames[1],safe.frames[1]);
assert.equal(hasPendingSaves(),false);
backupBlocked=true;
assert.ok(clear().saved);
assert.equal(decode(CAREER_KEY).credits,safe.credits+40);
assert.equal(hasPendingSaves(),false);
disk.delete(CAREER_KEY);
assert.equal(career().credits,0,'a deleted slot stays deleted');
console.log('V37–40 save compatibility, damaged JSON, interrupted storage, cross-tab merge and retry passed');
