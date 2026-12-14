const Redis = require('ioredis');
const { createApp } = require('./app');
const redis = new Redis(process.env.REDIS_URL || 'redis://localhost:6379');
createApp(redis).listen(process.env.PORT || 3000, () => console.log('gateway up'));
