const LOW_STOCK_THRESHOLD = 5;

const isLowStockTransition = (previousStock, currentStock) =>
  previousStock > LOW_STOCK_THRESHOLD &&
  currentStock <= LOW_STOCK_THRESHOLD;

module.exports = {
  LOW_STOCK_THRESHOLD,
  isLowStockTransition
};
