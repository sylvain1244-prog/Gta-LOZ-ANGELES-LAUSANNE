import assert from 'node:assert/strict';
import {freshImmersion,discover,purchase} from '../js/immersion.js';
const s=freshImmersion(), p={flon:{x:0,z:0}};
assert.equal(purchase(s,'flon',2000),0);assert.equal(discover(s,p,100,100).length,0);assert.equal(discover(s,p,0,0)[0].reward,100);assert.equal(discover(s,p,0,0).length,0);assert.equal(purchase(s,'flon',100),0);assert.equal(purchase(s,'flon',2000),1800);assert.equal(purchase(s,'flon',2000),0);assert.deepEqual(s.owned,['flon']);console.log('7 assertions + contrôle du patrimoine : OK');
