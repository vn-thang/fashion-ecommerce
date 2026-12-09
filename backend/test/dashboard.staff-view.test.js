const assert = require('node:assert/strict');
const test = require('node:test');

const dashboardRepository = require('../src/modules/dashboard/dashboard.repositoty');
const dashboardService = require('../src/modules/dashboard/dashboard.service');

test('staff dashboard omits admin metrics and does not query them', async () => {
  const originalMethods = { ...dashboardRepository };

  dashboardRepository.getSummary = async (
    _where,
    _startDate,
    _endDate,
    options
  ) => {
    assert.equal(options.includeAdminMetrics, false);
    return {
      totalOrders: 4,
      soldProducts: 6,
      pendingOrders: 1,
      shippingOrders: 2,
      cancelledOrders: 0,
      lowStockProducts: 3
    };
  };
  dashboardRepository.getOrderStatusChart = async () => ({
    PENDING: 1,
    SHIPPING: 2
  });
  dashboardRepository.getTopProducts = async () => [];
  dashboardRepository.getProductInfo = async () => [];
  dashboardRepository.getRevenueChart = async () => {
    assert.fail('Staff dashboard must not query revenue data');
  };
  dashboardRepository.getTopCustomers = async () => {
    assert.fail('Staff dashboard must not query customer spending');
  };
  dashboardRepository.getBrandRevenue = async () => {
    assert.fail('Staff dashboard must not query brand revenue');
  };
  dashboardRepository.getCategoryRevenue = async () => {
    assert.fail('Staff dashboard must not query category revenue');
  };

  try {
    const result = await dashboardService.getDashboard(
      { range: 'today' },
      { includeAdminMetrics: false }
    );

    assert.deepEqual(Object.keys(result).sort(), [
      'orderStatusChart',
      'summary',
      'topProducts'
    ]);
    assert.equal('revenue' in result.summary, false);
    assert.equal('newCustomers' in result.summary, false);
  } finally {
    Object.assign(dashboardRepository, originalMethods);
  }
});
