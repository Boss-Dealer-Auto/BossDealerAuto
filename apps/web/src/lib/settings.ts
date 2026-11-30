import { adminRequest } from "@/lib/admin-foundation";

export type BusinessProfile = { businessName: string | null; supportEmail: string | null; contactPhone: string | null; officeAddress: string | null; businessHours: string | null; websiteUrl: string | null; socialLinks: string[]; configured: boolean; updatedAt: string | null };
export type SettingsOverview = { business: { configured: boolean; updatedAt: string | null }; imports: { configured: boolean; operational: boolean } };
export type ImportSettings = { configured: boolean; operational: boolean; newRequestRouting: string | null; assignmentPolicy: string | null; customerNotifications: string | null; firstResponseTargetHours: number | null; followUpIntervalHours: number | null; escalationRules: string | null };
export type SettingHistory = { items: { id: string; createdAt: string; action: string; actor: { fullName: string } | null; oldValues: unknown; newValues: unknown }[]; total: number; page: number; pageSize: number };
export const settingsRequest = <T>(path = "", options: RequestInit = {}) => adminRequest<T>(`admin/settings${path}`, options);
