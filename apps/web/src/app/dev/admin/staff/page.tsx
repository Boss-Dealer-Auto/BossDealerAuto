import { StaffPage, StaffTabs } from '@/components/admin/staff-preview';
import StaffDirectory from './staff-directory';

export default function Page() {
  return (
    <StaffPage
      title="Staff Directory"
      description="Review authorised staff accounts, assigned roles, and administrative access."
    >
      <StaffTabs current="directory" />
      <StaffDirectory />
    </StaffPage>
  );
}
