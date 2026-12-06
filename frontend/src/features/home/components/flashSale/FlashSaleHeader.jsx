import { Fragment, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';

const calculateTimeLeft = endDate => {
  if (!endDate) return null;

  const difference = new Date(endDate).getTime() - Date.now();

  if (difference <= 0) {
    return {
      hours: '00',
      minutes: '00',
      seconds: '00'
    };
  }

  return {
    hours: String(Math.floor(difference / (1000 * 60 * 60))).padStart(2, '0'),
    minutes: String(Math.floor((difference % (1000 * 60 * 60)) / (1000 * 60))).padStart(2, '0'),
    seconds: String(Math.floor((difference % (1000 * 60)) / 1000)).padStart(2, '0')
  };
};

const FlashSaleHeader = ({ flashSale }) => {
  const [timeLeft, setTimeLeft] = useState(null);

  useEffect(() => {
    const interval = setInterval(() => {
      setTimeLeft(calculateTimeLeft(flashSale?.endDate));
    }, 1000);

    return () => clearInterval(interval);
  }, [flashSale?.endDate]);

  const countdown = useMemo(() => {
    if (!timeLeft) return null;

    return (
      <div className="flex items-center gap-1">

        {[timeLeft.hours, timeLeft.minutes, timeLeft.seconds].map(
          (item, index) => (
            <Fragment key={index}>
              <div className="bg-black text-white rounded px-2 py-1 text-sm font-bold min-w-[36px] text-center">
                {item}
              </div>

              {index < 2 && (
                <span className="font-bold text-gray-600">
                  :
                </span>
              )}
            </Fragment>
          )
        )}

      </div>
    );
  }, [timeLeft]);

  return (
    <div className="flex flex-wrap items-center justify-between gap-4 px-6 py-5 border-b border-gray-100 bg-gradient-to-r from-red-50 via-white to-white">

      {/* Bên trái */}
      <div className="flex flex-wrap items-center gap-5">

        <div className="flex items-center gap-2">

          <span className="text-3xl">
            ⚡
          </span>

          <div>
            <h2 className="text-2xl font-bold text-[#ee4d2d]  tracking-wide">
              Flash Sale
            </h2>

            {flashSale?.name && (
              <p className="text-sm text-gray-500">
                {flashSale.name}
              </p>
            )}
          </div>

        </div>

        {/* Countdown */}
        {countdown}

      </div>

      {/* Bên phải */}
      <Link
        to="/flashSales"
         className="flex items-center gap-1 text-sm font-medium text-rose-500 hover:text-rose-600 transition-colors"
      >
        Xem tất cả
             <svg
          className="w-4 h-4"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          viewBox="0 0 24 24"
        >
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            d="M9 5l7 7-7 7"
          />
        </svg>
      </Link>

    </div>
  );
};

export default FlashSaleHeader;