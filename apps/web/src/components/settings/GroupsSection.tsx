import { hubAvailable } from '../../hub/client';
import { GroupsConsent, WipeGroupsSection } from '../groups/GroupsConsent';
import '../../groups.css';

/** Privacy options of the friend groups; the Groups screen only links here. */
export function GroupsSection() {
  if (!hubAvailable()) return null;
  return (
    <>
      <GroupsConsent />
      <div id="setting-groups-wipe">
        <WipeGroupsSection />
      </div>
    </>
  );
}
