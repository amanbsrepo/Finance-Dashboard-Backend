// The API uses rupees with up to two decimals. The database stores whole paise.
const MAX_AMOUNT = 9999999999.99;

const toPaise = (rupees) => Math.round(rupees * 100);
const toRupees = (paise) => paise / 100;
const hasAtMostTwoDecimals = (rupees) => Number(rupees.toFixed(2)) === rupees;

module.exports = { MAX_AMOUNT, toPaise, toRupees, hasAtMostTwoDecimals };
