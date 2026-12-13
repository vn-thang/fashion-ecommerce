const parser = require('./inventory.excel.parser');
const preview = require('./inventory.excel.preview');
const workbook = require('./inventory.excel.workbook');
const operations = require('./inventory.excel.operations');

module.exports = {
  ...parser,
  ...preview,
  ...workbook,
  ...operations
};
