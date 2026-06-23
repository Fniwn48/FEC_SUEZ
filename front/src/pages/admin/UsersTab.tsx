import { useCallback, useMemo, useState } from 'react';
import {
  Button,
  Dialog,
  DialogActions,
  DialogBody,
  DialogContent,
  DialogSurface,
  DialogTitle,
  DialogTrigger,
  Dropdown,
  Field,
  Input,
  MessageBar,
  MessageBarBody,
  Option,
  Spinner,
  makeStyles,
  tokens,
} from '@fluentui/react-components';
import {
  DataGrid,
  DataGridBody,
  DataGridCell,
  DataGridHeader,
  DataGridHeaderCell,
  DataGridRow,
  createTableColumn,
} from '@fluentui/react-components';
import type { TableColumnDefinition } from '@fluentui/react-components';
import { Add24Regular, Delete24Regular } from '@fluentui/react-icons';
import { useAppContext } from '../../context/AppContext';
import { getApiErrorMessage } from '../../api/client';
import { USER_ROLES } from '../../utils/roles';
import type { User, UserRole } from '../../types';

const useStyles = makeStyles({
  toolbar: {
    display: 'flex',
    justifyContent: 'flex-end',
    marginBottom: tokens.spacingVerticalL,
  },
  grid: {
    overflowX: 'auto',
  },
  form: {
    display: 'flex',
    flexDirection: 'column',
    gap: tokens.spacingVerticalM,
  },
  actions: {
    display: 'flex',
    gap: tokens.spacingHorizontalXS,
  },
});

interface UserFormState {
  firstName: string;
  lastName: string;
  email: string;
  role: UserRole;
}

const emptyForm: UserFormState = {
  firstName: '',
  lastName: '',
  email: '',
  role: 'Utilisateur',
};

export function UsersTab() {
  const styles = useStyles();
  const { users, addUser, deleteUser } = useAppContext();

  const [form, setForm] = useState<UserFormState>(emptyForm);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [listError, setListError] = useState<string | null>(null);

  const handleSave = async () => {
    if (!form.email.trim() || !form.firstName.trim()) return;

    setSaving(true);
    setError(null);
    try {
      await addUser({
        firstName: form.firstName.trim(),
        lastName: form.lastName.trim(),
        email: form.email.trim(),
        role: form.role,
      });
      setDialogOpen(false);
      setForm(emptyForm);
    } catch (err) {
      setError(getApiErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = useCallback(
    async (id: string) => {
      setListError(null);
      try {
        await deleteUser(id);
      } catch (err) {
        setListError(getApiErrorMessage(err));
      }
    },
    [deleteUser],
  );

  const columns: TableColumnDefinition<User>[] = useMemo(
    () => [
      createTableColumn<User>({
        columnId: 'email',
        renderHeaderCell: () => 'E-mail',
        renderCell: (item) => item.email,
      }),
      createTableColumn<User>({
        columnId: 'firstName',
        renderHeaderCell: () => 'Prénom',
        renderCell: (item) => item.firstName || '—',
      }),
      createTableColumn<User>({
        columnId: 'lastName',
        renderHeaderCell: () => 'Nom',
        renderCell: (item) => item.lastName || '—',
      }),
      createTableColumn<User>({
        columnId: 'role',
        renderHeaderCell: () => 'Rôle',
        renderCell: (item) => item.role,
      }),
      createTableColumn<User>({
        columnId: 'actions',
        renderHeaderCell: () => 'Actions',
        renderCell: (item) => (
          <div className={styles.actions}>
            <Button
              appearance="subtle"
              icon={<Delete24Regular />}
              aria-label="Supprimer"
              onClick={() => handleDelete(item.id)}
            />
          </div>
        ),
      }),
    ],
    [handleDelete, styles.actions],
  );

  return (
    <>
      <div className={styles.toolbar}>
        <Dialog
          open={dialogOpen}
          onOpenChange={(_, data) => {
            setDialogOpen(data.open);
            if (!data.open) setError(null);
          }}
        >
          <DialogTrigger disableButtonEnhancement>
            <Button
              appearance="primary"
              icon={<Add24Regular />}
              onClick={() => {
                setForm(emptyForm);
                setError(null);
                setDialogOpen(true);
              }}
            >
              Ajouter
            </Button>
          </DialogTrigger>
          <DialogSurface>
            <DialogBody>
              <DialogTitle>Ajouter un utilisateur</DialogTitle>
              <DialogContent className={styles.form}>
                <Field label="E-mail" required>
                  <Input
                    type="email"
                    value={form.email}
                    onChange={(_, data) => setForm((f) => ({ ...f, email: data.value }))}
                    placeholder="adresse@entreprise.com"
                  />
                </Field>
                <Field label="Prénom" required>
                  <Input
                    value={form.firstName}
                    onChange={(_, data) => setForm((f) => ({ ...f, firstName: data.value }))}
                    placeholder="Prénom"
                  />
                </Field>
                <Field label="Nom">
                  <Input
                    value={form.lastName}
                    onChange={(_, data) => setForm((f) => ({ ...f, lastName: data.value }))}
                    placeholder="Nom"
                  />
                </Field>
                <Field label="Rôle" required>
                  <Dropdown
                    value={form.role}
                    selectedOptions={[form.role]}
                    onOptionSelect={(_, data) =>
                      setForm((f) => ({
                        ...f,
                        role: (data.optionValue as UserRole) ?? 'Utilisateur',
                      }))
                    }
                  >
                    {USER_ROLES.map((role) => (
                      <Option key={role} value={role}>
                        {role}
                      </Option>
                    ))}
                  </Dropdown>
                </Field>
                {error && (
                  <MessageBar intent="error">
                    <MessageBarBody>{error}</MessageBarBody>
                  </MessageBar>
                )}
              </DialogContent>
              <DialogActions>
                <DialogTrigger disableButtonEnhancement>
                  <Button appearance="secondary" disabled={saving}>
                    Annuler
                  </Button>
                </DialogTrigger>
                <Button
                  appearance="primary"
                  onClick={handleSave}
                  disabled={saving || !form.email.trim() || !form.firstName.trim()}
                  icon={saving ? <Spinner size="tiny" /> : undefined}
                >
                  Enregistrer
                </Button>
              </DialogActions>
            </DialogBody>
          </DialogSurface>
        </Dialog>
      </div>

      {listError && (
        <MessageBar intent="error" style={{ marginBottom: tokens.spacingVerticalM }}>
          <MessageBarBody>{listError}</MessageBarBody>
        </MessageBar>
      )}

      <div className={styles.grid}>
        <DataGrid items={users} columns={columns}>
          <DataGridHeader>
            <DataGridRow>
              {({ renderHeaderCell }) => (
                <DataGridHeaderCell>{renderHeaderCell()}</DataGridHeaderCell>
              )}
            </DataGridRow>
          </DataGridHeader>
          <DataGridBody<User>>
            {({ item, rowId }) => (
              <DataGridRow<User> key={rowId}>
                {({ renderCell }) => <DataGridCell>{renderCell(item)}</DataGridCell>}
              </DataGridRow>
            )}
          </DataGridBody>
        </DataGrid>
      </div>
    </>
  );
}
