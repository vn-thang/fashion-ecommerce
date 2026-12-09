const UserHeader = () => {
  return (
    <div className="flex items-center justify-between">
      <div>
        <h1 className="text-xl font-black text-slate-800">
          Quản lý người dùng
        </h1>

        <p className="text-gray-500 mt-1">
          Quản lý tài khoản, vai trò và trạng thái người dùng.
        </p>
      </div>
    </div>
  );
};

export default UserHeader;