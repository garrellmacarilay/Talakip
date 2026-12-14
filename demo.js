const sample = [
  ["Shopee payout", 18500, "Sales", "SH-204"],
  ["Courier delivery", -350, "Delivery expense", ""],
  ["Store supplies", -12000, "Supplies", "S-202"],
  ["Weekend sales", 30000, "Sales", "WS-201"],
];
const money = new Intl.NumberFormat("en-PH", {
  style: "currency",
  currency: "PHP",
  minimumFractionDigits: 0,
  maximumFractionDigits: 2,
});
const format = (n) => money.format(n / 100);
const initial = () =>
  sample.map(([name, amount, category, ref]) => ({
    name,
    amount: amount * 100,
    category,
    ref,
  }));
const rules = {
  "Delivery expense": [
    "You paid a courier to deliver an order.",
    "Nagbayad ka sa courier para maihatid ang order.",
  ],
  Supplies: [
    "You bought materials for your shop.",
    "Bumili ka ng mga gamit para sa tindahan.",
  ],
  Sales: [
    "A customer paid for your goods or services.",
    "Nagbayad ang customer para sa produkto o serbisyo mo.",
  ],
};
function guide({ name, flow }) {
  const text = name.toLowerCase();
  const key =
    flow === "in"
      ? /sale|benta|bayad|payout|sold/.test(text) && "Sales"
      : /delivery|courier|shipping|padala/.test(text)
        ? "Delivery expense"
        : /suppl|packaging|gamit|tape/.test(text) && "Supplies";
  return key;
}
export { initial, format, rules, guide };
