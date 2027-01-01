const client = require("../config/redisClient");

// bring data from cache if available, otherwise fetch from database and store in cache
module.exports.getOrSetCache = async (key, ttl = 600, fetchCallback) => {
  try {
    const cachedData = await client.get(key);
    if (cachedData) {
      return JSON.parse(cachedData);
    }
  } catch (error) {
    console.error("Error fetching from cache:", error);
  }

  const freshData = await fetchCallback();

  if (freshData) {
    try {
      await client.setEx(key, ttl, JSON.stringify(freshData));
    } catch (error) {
      console.error("Error setting cache:", error);
    }
  }

  return freshData;
};

// clear cache for specific keys or patterns
module.exports.clearCache = async (patterns) => {
  try {
    const patternList = Array.isArray(patterns) ? patterns : [patterns];

    for (const pattern of patternList) {
      if (pattern.includes("*")) {
        const keys = await client.keys(pattern);
        if (keys.length > 0) {
          await client.del(keys);
        }
      } else {
        await client.del(pattern);
      }
    }
  } catch (err) {
    console.error("Error clearing cache:", err);
  }
};
