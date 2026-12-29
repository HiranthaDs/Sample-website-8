export function canReadMonthlyReport(admin, businessId) {
  return (
    admin.isSuperAdmin ||
    admin.memberships.some(
      (membership) =>
        membership.business_id === businessId &&
        ["business_admin", "operations_staff"].includes(membership.roles?.code),
    )
  );
}
