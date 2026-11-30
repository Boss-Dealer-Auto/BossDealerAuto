import { adminRequest } from "@/lib/admin-foundation";

export type BlogStatus = "DRAFT" | "PUBLISHED" | "ARCHIVED";
export type BlogCategory = { id: string; name: string; slug: string };
export type BlogPost = { id: string; title: string; slug: string; excerpt: string | null; content: string | null; featuredImageUrl: string | null; categoryId: string | null; category: BlogCategory | null; seoTitle: string | null; metaDescription: string | null; status: BlogStatus; updatedAt: string; publishedAt: string | null; author: { fullName: string } };
export type BlogList = { items: BlogPost[]; total: number; page: number; pageSize: number };
export type BlogSummary = { total: number; counts: Record<BlogStatus, number> };
export const blogRequest = <T>(path = "", options: RequestInit = {}) => adminRequest<T>(`admin/blog${path}`, options);
