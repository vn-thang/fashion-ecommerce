const multer = require('multer');

const MAX_FILE_SIZE = 5 * 1024 * 1024;
const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: MAX_FILE_SIZE,
    files: 1
  },
  fileFilter: (req, file, callback) => {
    if (!/\.xlsx$/i.test(file.originalname)) {
      return callback(new Error('Chỉ hỗ trợ file Excel .xlsx.'));
    }
    callback(null, true);
  }
});

const excelUpload = (req, res, next) => {
  upload.single('file')(req, res, error => {
    if (error instanceof multer.MulterError) {
      return res.status(400).json({
        success: false,
        message:
          error.code === 'LIMIT_FILE_SIZE'
            ? 'File Excel không được vượt quá 5 MB.'
            : `Không thể tải file Excel: ${error.message}`
      });
    }
    if (error) {
      return res.status(400).json({
        success: false,
        message: error.message || 'Không thể tải file Excel.'
      });
    }
    if (!req.file) {
      return res.status(400).json({
        success: false,
        message: 'Vui lòng chọn file Excel .xlsx.'
      });
    }
    if (
      req.file.buffer.length < 4 ||
      req.file.buffer[0] !== 0x50 ||
      req.file.buffer[1] !== 0x4b
    ) {
      return res.status(400).json({
        success: false,
        message: 'File tải lên không phải file Excel .xlsx hợp lệ.'
      });
    }
    next();
  });
};

module.exports = excelUpload;
