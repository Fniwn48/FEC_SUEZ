import {
  Tab,
  TabList,
  makeStyles,
  tokens,
} from '@fluentui/react-components';
import type { SelectTabData, SelectTabEvent } from '@fluentui/react-components';
import { useState } from 'react';
import { ReferentielTab } from './admin/ReferentielTab';
import { ImportTab } from './admin/ImportTab';
import { UsersTab } from './admin/UsersTab';

const useStyles = makeStyles({
  tabs: {
    marginBottom: tokens.spacingVerticalXXL,
  },
});

export function AdminPage() {
  const styles = useStyles();
  const [selectedTab, setSelectedTab] = useState<string>('referentiel');

  const onTabSelect = (_: SelectTabEvent, data: SelectTabData) => {
    setSelectedTab(data.value as string);
  };

  return (
    <>
      <TabList
        className={styles.tabs}
        selectedValue={selectedTab}
        onTabSelect={onTabSelect}
      >
        <Tab value="referentiel">Référentiel</Tab>
        <Tab value="import">Import de fichiers</Tab>
        <Tab value="utilisateurs">Utilisateurs</Tab>
      </TabList>

      {selectedTab === 'referentiel' && <ReferentielTab />}
      {selectedTab === 'import' && <ImportTab />}
      {selectedTab === 'utilisateurs' && <UsersTab />}
    </>
  );
}
