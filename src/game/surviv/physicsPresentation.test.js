import test from 'node:test';
import assert from 'node:assert/strict';
import { grenadeSnapshotBounced, lootBurstPosition, projectileLeadTicks } from './physicsPresentation.js';

test('grenades never visually extrapolate through the next unknown wall',()=>{
    for(const age of [0,10,25,200]) assert.equal(projectileLeadTicks({isGrenade:true},age),0);
    assert.equal(projectileLeadTicks({weaponType:'grenade'},100),0);
    assert.equal(projectileLeadTicks({weaponType:'m9'},25),1);
    assert.equal(projectileLeadTicks({weaponType:'m9'},1000),1.15);
});
test('a new bounce snaps onto the collision-checked trajectory, firearm packets do not',()=>{
    assert.equal(grenadeSnapshotBounced({isGrenade:true,bounceCount:1},{bounceCount:0}),true);
    assert.equal(grenadeSnapshotBounced({isGrenade:true,bounceCount:1},{bounceCount:1}),false);
    assert.equal(grenadeSnapshotBounced({weaponType:'m9',bounceCount:1},{}),false);
});
test('loot pop animation stays on the checked ground segment, including north-wall drops',()=>{
    const item={spawnX:40,spawnY:-80,x:60,y:-70};
    for(let i=0;i<=100;i++) {
        const p=lootBurstPosition(item,i/100);
        assert.ok(p.x>=40 && p.x<=60 && p.y>=-80 && p.y<=-70);
        assert.ok(Math.abs((p.x-40)*10-(p.y+80)*20)<1e-8);
    }
    assert.deepEqual(lootBurstPosition(item,0),{x:40,y:-80});
    assert.deepEqual(lootBurstPosition(item,1),{x:60,y:-70});
});
