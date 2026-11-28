import test from 'node:test';import assert from 'node:assert/strict';import {parse,execute} from '../executor.mjs';
test('deny by default',()=>{for(const x of ['.reiniciar','.ban','.get','.ping extra','.cep 12','.clima','.provavel','hello'])assert.throws(()=>parse(x));});
test('aliases and normalized CEP',()=>{assert.equal(parse('.provável teste').name,'provavel');assert.equal(parse('.cep 09921-000').name,'cep');});
test('real local executor',async()=>{assert.match(await execute(parse('.ping')),/Pong/);assert.match(await execute(parse('.provavel teste')),/Aleatório/);});