const PartnerBadge = ({
  className = "h-10 w-auto",
  loading = "eager",
}) => {
  return (
    <img
      src="/partners/hostinger-partner-badge-dark.svg"
      alt="Official Hostinger Partner"
      width="80"
      height="30"
      loading={loading}
      decoding="async"
      className={`block shrink-0 select-none ${className}`}
    />
  );
};

export default PartnerBadge;
