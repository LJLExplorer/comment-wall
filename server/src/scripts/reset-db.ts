import fs from 'node:fs';
import { config } from '../config';
import { Store } from '../db';
import { seedDemoData, seedInfo } from '../seed';

const targets = [config.dbPath, `${config.dbPath}-wal`, `${config.dbPath}-shm`];
for (const target of targets) {
  if (fs.existsSync(target)) {
    fs.rmSync(target, { force: true });
    console.log(`removed ${target}`);
  }
}

const store = new Store(config.dbPath);
seedDemoData(store);
console.log(`seeded ${seedInfo.users.length} users, password: ${seedInfo.password}`);
for (const user of seedInfo.users) console.log(`  ${user.email}  ${user.name}`);
store.close();
