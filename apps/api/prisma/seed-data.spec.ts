import {
  blogCategories,
  documentTypes,
  permissions,
  roles,
  salesPermissionPrefixes,
} from './seed-data.js';

describe('database seed contract', () => {
  it('contains the required reference data without duplicate identifiers', () => {
    expect(roles).toHaveLength(3);
    expect(documentTypes).toHaveLength(10);
    expect(blogCategories).toHaveLength(7);

    expect(new Set(roles.map(({ code }) => code)).size).toBe(roles.length);
    expect(new Set(permissions.map(({ code }) => code)).size).toBe(permissions.length);
    expect(new Set(documentTypes.map(({ code }) => code)).size).toBe(documentTypes.length);
    expect(new Set(blogCategories.map(({ slug }) => slug)).size).toBe(blogCategories.length);
  });

  it('does not grant Content Admin access to sales records', () => {
    const contentAdmin = roles.find(({ code }) => code === 'content_admin');

    expect(contentAdmin).toBeDefined();
    expect(contentAdmin?.permissionCodes).toEqual(['blog.read', 'blog.manage']);
    expect(
      contentAdmin?.permissionCodes.some((permission) =>
        salesPermissionPrefixes.some((prefix) => permission.startsWith(prefix)),
      ),
    ).toBe(false);
  });
});
