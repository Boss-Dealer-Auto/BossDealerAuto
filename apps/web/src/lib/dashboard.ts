export type ContentDashboardData = {
  generatedAt: string;
  summary: { total: number; draft: number; published: number; archived: number };
  recentPosts: { id: string; title: string; slug: string; status: 'DRAFT' | 'PUBLISHED' | 'ARCHIVED'; updatedAt: string; publishedAt: string | null; category: { id: string; name: string } | null; author: { fullName: string } | null }[];
};

export type SuperDashboardData = {
  generatedAt: string;
  summary: { availableVehicles: number; newBuyerLeads: number; sellRequestsReceived: number; activeImportRequests: number; requestsNeedingReview: number; openBuyerEnquiries: number };
  pipeline: { new: number; underReview: number; inProgress: number; completed: number; closed: number };
  attention: { newBuyerLeads: number; sellerRequestsToReview: number; importRequestsToReview: number };
  team: { activeStaff: number; totalStaff: number; pendingInvitations: number };
  activity: { from: string; to: string; timezone: 'UTC'; daily: { date: string; leads: number; sellRequests: number; importRequests: number }[] };
};
