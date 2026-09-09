'use client';

import {
  useEffect,
  useRef,
  useState,
  type DragEvent,
  type FormEvent,
  type KeyboardEvent,
} from 'react';
import {
  getCountries,
  getCountryCallingCode,
  getExampleNumber,
  parsePhoneNumberFromString,
  validatePhoneNumberLength,
  type CountryCode,
} from 'libphonenumber-js';
import examples from 'libphonenumber-js/examples.mobile.json';
import { apiRequest } from '@/lib/api/client';
import { getBrowserSupabaseClient } from '@/lib/supabase/browser';

export interface EmergencyContactView {
  id: string;
  name: string;
  relationship: string | null;
  phoneNumber: string;
  email: string | null;
  sortOrder: number;
}

interface EmergencyContactsManagerProps {
  initialContacts: EmergencyContactView[];
}

interface ContactDraft {
  name: string;
  relationship: string;
  countryCode: CountryCode;
  phoneNumber: string;
  email: string;
}

const emptyDraft: ContactDraft = {
  name: '',
  relationship: '',
  countryCode: 'IN',
  phoneNumber: '',
  email: '',
};

function clampNationalPhoneDigits(
  value: string,
  countryCode: CountryCode,
): string {
  let digits =
    value
      .replace(/\D/g, '')
      .slice(0, 20);

  /*
   * India uses a 10-digit national mobile-number input
   * beside the +91 country selector in this UI.
   *
   * Other countries keep the metadata-driven maximum
   * supported by libphonenumber-js because their valid
   * national-number lengths can vary.
   */
  if (countryCode === 'IN') {
    return digits.slice(0, 10);
  }

  while (
    digits.length > 0 &&
    validatePhoneNumberLength(
      digits,
      countryCode,
    ) === 'TOO_LONG'
  ) {
    digits = digits.slice(0, -1);
  }

  return digits;
}

const regionNames = new Intl.DisplayNames(
  ['en'],
  {
    type: 'region',
  },
);

const countryOptions = getCountries()
  .map((countryCode) => {
    const callingCode =
      getCountryCallingCode(countryCode);
    const countryName =
      regionNames.of(countryCode) ?? countryCode;

    return {
      countryCode,
      callingCode,
      countryName,
      fullLabel: `${countryName} +${callingCode}`,
    };
  })
  .sort((left, right) =>
    left.fullLabel.localeCompare(
      right.fullLabel,
    ),
  );

interface CountryCallingCodeSelectProps {
  id: string;
  value: CountryCode;
  onChange: (countryCode: CountryCode) => void;
  disabled: boolean;
}

function CountryCallingCodeSelect({
  id,
  value,
  onChange,
  disabled,
}: CountryCallingCodeSelectProps) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [activeIndex, setActiveIndex] = useState(0);
  const [placement, setPlacement] = useState<
    'up' | 'down'
  >('down');

  const rootRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);

  const selectedCountry =
    countryOptions.find(
      (option) => option.countryCode === value,
    ) ?? countryOptions[0];

  const normalizedQuery =
    query.trim().toLocaleLowerCase();

  const filteredCountries =
    normalizedQuery.length === 0
      ? countryOptions
      : countryOptions.filter((option) => {
          const callingCodeQuery =
            normalizedQuery.replace(/^\+/, '');

          return (
            option.countryName
              .toLocaleLowerCase()
              .includes(normalizedQuery) ||
            option.countryCode
              .toLocaleLowerCase()
              .includes(normalizedQuery) ||
            option.callingCode.includes(
              callingCodeQuery,
            )
          );
        });

  useEffect(() => {
    if (!open) {
      return;
    }

    function handlePointerDown(
      event: PointerEvent,
    ) {
      if (
        rootRef.current &&
        !rootRef.current.contains(
          event.target as Node,
        )
      ) {
        setOpen(false);
        setQuery('');
      }
    }

    document.addEventListener(
      'pointerdown',
      handlePointerDown,
    );

    return () => {
      document.removeEventListener(
        'pointerdown',
        handlePointerDown,
      );
    };
  }, [open]);

  useEffect(() => {
    if (open) {
      searchRef.current?.focus();
    }
  }, [open]);

  function toggleOpen() {
    if (open) {
      setOpen(false);
      setQuery('');
      return;
    }

    const selectedIndex =
      countryOptions.findIndex(
        (option) =>
          option.countryCode === value,
      );

    const bounds =
      rootRef.current?.getBoundingClientRect();

    if (bounds) {
      const estimatedMenuHeight = 350;
      const spaceBelow =
        window.innerHeight - bounds.bottom;
      const spaceAbove = bounds.top;

      setPlacement(
        spaceBelow < estimatedMenuHeight &&
          spaceAbove > spaceBelow
          ? 'up'
          : 'down',
      );
    }

    setActiveIndex(
      selectedIndex >= 0
        ? selectedIndex
        : 0,
    );
    setOpen(true);
  }

  function closeAndReturnFocus() {
    setOpen(false);
    setQuery('');
    buttonRef.current?.focus();
  }

  function selectCountry(
    countryCode: CountryCode,
  ) {
    onChange(countryCode);
    closeAndReturnFocus();
  }

  function handleSearchKeyDown(
    event: KeyboardEvent<HTMLInputElement>,
  ) {
    if (event.key === 'Escape') {
      event.preventDefault();
      closeAndReturnFocus();
      return;
    }

    if (filteredCountries.length === 0) {
      return;
    }

    if (event.key === 'ArrowDown') {
      event.preventDefault();
      setActiveIndex((current) =>
        Math.min(
          current + 1,
          filteredCountries.length - 1,
        ),
      );
      return;
    }

    if (event.key === 'ArrowUp') {
      event.preventDefault();
      setActiveIndex((current) =>
        Math.max(current - 1, 0),
      );
      return;
    }

    if (event.key === 'Enter') {
      event.preventDefault();

      const option =
        filteredCountries[activeIndex];

      if (option) {
        selectCountry(option.countryCode);
      }
    }
  }

  return (
    <div
      className="phone-country-select"
      ref={rootRef}
    >
      <button
        ref={buttonRef}
        id={id}
        className="phone-country-select__button"
        type="button"
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-controls={`${id}-menu`}
        onClick={toggleOpen}
        disabled={disabled}
      >
        <span
          className={`phone-country-flag fi fi-${selectedCountry.countryCode.toLowerCase()}`}
          aria-hidden="true"
        />
        <span className="phone-country-select__code">
          +{selectedCountry.callingCode}
        </span>
        <span
          className="phone-country-select__chevron"
          aria-hidden="true"
        >
          ▾
        </span>
      </button>

      {open ? (
        <div
          id={`${id}-menu`}
          className={
            placement === 'up'
              ? 'phone-country-menu phone-country-menu--up'
              : 'phone-country-menu'
          }
          role="dialog"
          aria-label="Choose country calling code"
        >
          <div className="phone-country-menu__search">
            <label
              className="sr-only"
              htmlFor={`${id}-search`}
            >
              Search country or calling code
            </label>

            <input
              ref={searchRef}
              id={`${id}-search`}
              type="search"
              value={query}
              onChange={(event) =>
                setQuery(event.target.value)
              }
              onKeyDown={handleSearchKeyDown}
              placeholder="Search country or code"
              autoComplete="off"
              aria-controls={`${id}-options`}
            />
          </div>

          <div
            id={`${id}-options`}
            className="phone-country-menu__options"
            role="listbox"
            aria-label="Countries"
          >
            {filteredCountries.length === 0 ? (
              <p className="phone-country-menu__empty">
                No countries found.
              </p>
            ) : (
              filteredCountries.map(
                (option, index) => {
                  const selected =
                    option.countryCode === value;
                  const active =
                    index === activeIndex;

                  return (
                    <button
                      key={option.countryCode}
                      className={
                        active
                          ? 'phone-country-option phone-country-option--active'
                          : 'phone-country-option'
                      }
                      type="button"
                      role="option"
                      aria-selected={selected}
                      onMouseEnter={() =>
                        setActiveIndex(index)
                      }
                      onClick={() =>
                        selectCountry(
                          option.countryCode,
                        )
                      }
                    >
                      <span className="phone-country-option__identity">
                        <span
                          className={`phone-country-flag fi fi-${option.countryCode.toLowerCase()}`}
                          aria-hidden="true"
                        />
                        <span>
                          {option.countryName}
                        </span>
                      </span>

                      <span className="phone-country-option__code">
                        +{option.callingCode}
                      </span>
                    </button>
                  );
                },
              )
            )}
          </div>
        </div>
      ) : null}
    </div>
  );
}

function toCanonicalPhoneNumber(
  draft: ContactDraft,
): string | null {
  const parsed = parsePhoneNumberFromString(
    draft.phoneNumber,
    draft.countryCode,
  );

  if (!parsed || !parsed.isValid()) {
    return null;
  }

  return parsed.number;
}

async function getAccessToken(): Promise<string> {
  const client = getBrowserSupabaseClient();

  if (!client) {
    throw new Error(
      'Authentication is not configured for this environment.',
    );
  }

  const {
    data: sessionData,
    error: sessionError,
  } = await client.auth.getSession();

  const accessToken =
    sessionData.session?.access_token ?? null;

  if (sessionError || !accessToken) {
    throw new Error(
      'Your authenticated session is no longer available.',
    );
  }

  return accessToken;
}

export function EmergencyContactsManager({
  initialContacts,
}: EmergencyContactsManagerProps) {
  const [contacts, setContacts] =
    useState(initialContacts);
  const [draft, setDraft] =
    useState<ContactDraft>(emptyDraft);
  const [editingId, setEditingId] =
    useState<string | null>(null);
  const [editingDraft, setEditingDraft] =
    useState<ContactDraft>(emptyDraft);
  const [pendingAction, setPendingAction] =
    useState<string | null>(null);
  const [message, setMessage] =
    useState<string | null>(null);
  const [messageKind, setMessageKind] =
    useState<'success' | 'error'>('success');

  const [
    draggedContactId,
    setDraggedContactId,
  ] = useState<string | null>(null);

  const [
    dragOverContactId,
    setDragOverContactId,
  ] = useState<string | null>(null);

  useEffect(() => {
    if (!message) {
      return;
    }

    const timeoutId =
      window.setTimeout(
        () => {
          setMessage(null);
        },
        messageKind === 'success'
          ? 6_000
          : 8_000,
      );

    return () => {
      window.clearTimeout(timeoutId);
    };
  }, [message, messageKind]);

  function changeCreateDraft(
    value: ContactDraft,
  ) {
    setMessage(null);
    setDraft(value);
  }

  function changeEditingDraft(
    value: ContactDraft,
  ) {
    setMessage(null);
    setEditingDraft(value);
  }

  function validateDraft(
    value: ContactDraft,
  ): string | null {
    const name = value.name.trim();
    const relationship = value.relationship.trim();
    const phoneNumber = value.phoneNumber.trim();
    const email = value.email.trim();

    if (!name) {
      return 'Contact name is required.';
    }

    if (name.length > 160) {
      return 'Contact name must be 160 characters or fewer.';
    }

    if (relationship.length > 80) {
      return 'Relationship must be 80 characters or fewer.';
    }

    if (!phoneNumber) {
      return 'Phone number is required.';
    }

    if (!toCanonicalPhoneNumber(value)) {
      return 'Enter a valid phone number for the selected country.';
    }

    if (email.length > 320) {
      return 'Email address must be 320 characters or fewer.';
    }

    return null;
  }

  function requestBody(value: ContactDraft) {
    const relationship = value.relationship.trim();
    const email = value.email.trim();
    const phoneNumber =
      toCanonicalPhoneNumber(value);

    if (!phoneNumber) {
      throw new Error(
        'A valid phone number is required.',
      );
    }

    return {
      name: value.name.trim(),
      relationship:
        relationship.length > 0
          ? relationship
          : null,
      phoneNumber,
      email:
        email.length > 0
          ? email
          : null,
    };
  }

  async function handleCreate(
    event: FormEvent<HTMLFormElement>,
  ) {
    event.preventDefault();
    setMessage(null);

    const validationMessage =
      validateDraft(draft);

    if (validationMessage) {
      setMessageKind('error');
      setMessage(validationMessage);
      return;
    }

    setPendingAction('create');

    try {
      const accessToken =
        await getAccessToken();

      const created =
        await apiRequest<EmergencyContactView>(
          '/api/v1/me/emergency-contacts',
          {
            method: 'POST',
            accessToken,
            headers: {
              'Content-Type': 'application/json',
            },
            body: JSON.stringify(
              requestBody(draft),
            ),
          },
        );

      setContacts((current) => [
        ...current,
        created,
      ]);
      setDraft(emptyDraft);
      setMessageKind('success');
      setMessage(
        'Emergency contact added successfully.',
      );
    } catch {
      setMessageKind('error');
      setMessage(
        'Unable to add the emergency contact right now. Please try again.',
      );
    } finally {
      setPendingAction(null);
    }
  }

  function startEditing(
    contact: EmergencyContactView,
  ) {
    const parsedPhone =
      parsePhoneNumberFromString(
        contact.phoneNumber,
      );

    setMessage(null);
    setEditingId(contact.id);
    setEditingDraft({
      name: contact.name,
      relationship:
        contact.relationship ?? '',
      countryCode:
        parsedPhone?.country ?? 'IN',
      phoneNumber:
        parsedPhone?.nationalNumber ??
        contact.phoneNumber,
      email: contact.email ?? '',
    });
  }

  function cancelEditing() {
    setEditingId(null);
    setEditingDraft(emptyDraft);
  }

  async function handleUpdate(
    event: FormEvent<HTMLFormElement>,
    contactId: string,
  ) {
    event.preventDefault();
    setMessage(null);

    const validationMessage =
      validateDraft(editingDraft);

    if (validationMessage) {
      setMessageKind('error');
      setMessage(validationMessage);
      return;
    }

    setPendingAction(`update:${contactId}`);

    try {
      const accessToken =
        await getAccessToken();

      const updated =
        await apiRequest<EmergencyContactView>(
          `/api/v1/me/emergency-contacts/${contactId}`,
          {
            method: 'PATCH',
            accessToken,
            headers: {
              'Content-Type': 'application/json',
            },
            body: JSON.stringify(
              requestBody(editingDraft),
            ),
          },
        );

      setContacts((current) =>
        current.map((contact) =>
          contact.id === contactId
            ? updated
            : contact,
        ),
      );

      cancelEditing();
      setMessageKind('success');
      setMessage(
        'Emergency contact updated successfully.',
      );
    } catch {
      setMessageKind('error');
      setMessage(
        'Unable to update the emergency contact right now. Please try again.',
      );
    } finally {
      setPendingAction(null);
    }
  }

  async function handleDelete(
    contact: EmergencyContactView,
  ) {
    const confirmed = window.confirm(
      `Remove ${contact.name} from your emergency contacts?`,
    );

    if (!confirmed) {
      return;
    }

    setMessage(null);
    setPendingAction(`delete:${contact.id}`);

    try {
      const accessToken =
        await getAccessToken();

      await apiRequest<void>(
        `/api/v1/me/emergency-contacts/${contact.id}`,
        {
          method: 'DELETE',
          accessToken,
        },
      );

      setContacts((current) =>
        current.filter(
          (item) => item.id !== contact.id,
        ),
      );

      if (editingId === contact.id) {
        cancelEditing();
      }

      setMessageKind('success');
      setMessage(
        'Emergency contact removed successfully.',
      );
    } catch {
      setMessageKind('error');
      setMessage(
        'Unable to remove the emergency contact right now. Please try again.',
      );
    } finally {
      setPendingAction(null);
    }
  }

  function reorderedContacts(
    movingContactId: string,
    targetContactId: string,
  ): EmergencyContactView[] | null {
    const sourceIndex =
      contacts.findIndex(
        (contact) =>
          contact.id === movingContactId,
      );

    const targetIndex =
      contacts.findIndex(
        (contact) =>
          contact.id === targetContactId,
      );

    if (
      sourceIndex < 0 ||
      targetIndex < 0 ||
      sourceIndex === targetIndex
    ) {
      return null;
    }

    const nextContacts = [...contacts];

    const [movingContact] =
      nextContacts.splice(
        sourceIndex,
        1,
      );

    if (!movingContact) {
      return null;
    }

    nextContacts.splice(
      targetIndex,
      0,
      movingContact,
    );

    return nextContacts.map(
      (contact, index) => ({
        ...contact,
        sortOrder: index,
      }),
    );
  }

  async function persistContactOrder(
    nextContacts: EmergencyContactView[],
    previousContacts: EmergencyContactView[],
  ): Promise<void> {
    setMessage(null);
    setPendingAction('reorder');
    setContacts(nextContacts);

    let accessToken: string | null = null;

    try {
      accessToken =
        await getAccessToken();

      const persistedContacts =
        await apiRequest<
          EmergencyContactView[]
        >(
          '/api/v1/me/emergency-contacts/order',
          {
            method: 'PUT',
            accessToken,
            headers: {
              'Content-Type':
                'application/json',
            },
            body: JSON.stringify({
              contactIds:
                nextContacts.map(
                  (contact) => contact.id,
                ),
            }),
          },
        );

      setContacts(persistedContacts);

      setMessageKind('success');
      setMessage(
        'Emergency contact priority updated.',
      );
    } catch {
      /*
       * Persistent backend state is authoritative.
       * Refetch it after a failed reorder rather than
       * trusting the optimistic browser state.
       */
      try {
        const token =
          accessToken ??
          (await getAccessToken());

        const authoritativeContacts =
          await apiRequest<
            EmergencyContactView[]
          >(
            '/api/v1/me/emergency-contacts',
            {
              accessToken: token,
            },
          );

        setContacts(
          authoritativeContacts,
        );
      } catch {
        setContacts(previousContacts);
      }

      setMessageKind('error');
      setMessage(
        'Unable to save the new contact priority. The saved order has been restored.',
      );
    } finally {
      setPendingAction(null);
      setDraggedContactId(null);
      setDragOverContactId(null);
    }
  }

  function handleContactDragStart(
    event: DragEvent<HTMLButtonElement>,
    contactId: string,
  ) {
    if (
      pendingAction !== null ||
      editingId !== null ||
      contacts.length < 2
    ) {
      event.preventDefault();
      return;
    }

    setMessage(null);
    setDraggedContactId(contactId);

    event.dataTransfer.effectAllowed =
      'move';

    event.dataTransfer.setData(
      'text/plain',
      contactId,
    );
  }

  function handleContactDrop(
    event: DragEvent<HTMLElement>,
    targetContactId: string,
  ) {
    event.preventDefault();

    if (
      !draggedContactId ||
      pendingAction !== null ||
      editingId !== null
    ) {
      setDraggedContactId(null);
      setDragOverContactId(null);
      return;
    }

    const previousContacts =
      contacts;

    const nextContacts =
      reorderedContacts(
        draggedContactId,
        targetContactId,
      );

    if (!nextContacts) {
      setDraggedContactId(null);
      setDragOverContactId(null);
      return;
    }

    void persistContactOrder(
      nextContacts,
      previousContacts,
    );
  }

  function moveContactByOffset(
    contactId: string,
    offset: -1 | 1,
  ) {
    if (
      pendingAction !== null ||
      editingId !== null ||
      contacts.length < 2
    ) {
      return;
    }

    const currentIndex =
      contacts.findIndex(
        (contact) =>
          contact.id === contactId,
      );

    const targetIndex =
      currentIndex + offset;

    if (
      currentIndex < 0 ||
      targetIndex < 0 ||
      targetIndex >= contacts.length
    ) {
      return;
    }

    const previousContacts =
      contacts;

    const nextContacts =
      [...contacts];

    const [movingContact] =
      nextContacts.splice(
        currentIndex,
        1,
      );

    if (!movingContact) {
      return;
    }

    nextContacts.splice(
      targetIndex,
      0,
      movingContact,
    );

    const normalizedContacts =
      nextContacts.map(
        (contact, index) => ({
          ...contact,
          sortOrder: index,
        }),
      );

    void persistContactOrder(
      normalizedContacts,
      previousContacts,
    );
  }

  function handleReorderKeyDown(
    event: KeyboardEvent<HTMLButtonElement>,
    contactId: string,
  ) {
    if (event.key === 'ArrowUp') {
      event.preventDefault();

      moveContactByOffset(
        contactId,
        -1,
      );

      return;
    }

    if (event.key === 'ArrowDown') {
      event.preventDefault();

      moveContactByOffset(
        contactId,
        1,
      );
    }
  }

  const canReorderContacts =
    contacts.length > 1 &&
    pendingAction === null &&
    editingId === null;

  return (
    <div className="contacts-manager tourist-emergency-contacts-layout">
      <form
        className="app-form-card emergency-contact-create-card"
        onSubmit={(event) => {
          if (editingId) {
            void handleUpdate(
              event,
              editingId,
            );
            return;
          }

          void handleCreate(event);
        }}
      >
        <div className="app-form-card__heading">
          <h2>
            {editingId
              ? 'Edit emergency contact'
              : 'Add emergency contact'}
          </h2>

          <p>
            {editingId
              ? 'Update the saved contact details. Changes are applied only after you save them.'
              : 'Store contact details for someone you trust. Adding a contact does not automatically notify or contact that person.'}
          </p>
        </div>

        <ContactFields
          draft={
            editingId
              ? editingDraft
              : draft
          }
          onChange={
            editingId
              ? changeEditingDraft
              : changeCreateDraft
          }
          prefix={
            editingId
              ? `edit-${editingId}`
              : 'new-contact'
          }
          disabled={pendingAction !== null}
        />

        <div className="app-form-actions">
          {editingId ? (
            <button
              className="button button--secondary"
              type="button"
              onClick={cancelEditing}
              disabled={pendingAction !== null}
            >
              Cancel
            </button>
          ) : null}

          <button
            className="button button--primary"
            type="submit"
            disabled={pendingAction !== null}
          >
            {editingId
              ? pendingAction ===
                `update:${editingId}`
                ? 'Saving…'
                : 'Save changes'
              : pendingAction === 'create'
                ? 'Adding…'
                : 'Add contact'}
          </button>
        </div>
      </form>

      {message ? (
        <div
          className={
            messageKind === 'success'
              ? 'app-form-message app-form-message--success'
              : 'app-form-message app-form-message--error'
          }
          role={
            messageKind === 'error'
              ? 'alert'
              : 'status'
          }
        >
          {message}
        </div>
      ) : null}

      <section
        className="contacts-section emergency-contact-saved-panel"
        aria-labelledby="saved-contacts-title"
      >
        <div className="contacts-section__heading">
          <div>
            <h2 id="saved-contacts-title">
              Saved contacts
            </h2>

            <p>
              {contacts.length === 0
                ? 'No emergency contacts have been added yet.'
                : `${contacts.length} ${
                    contacts.length === 1
                      ? 'contact'
                      : 'contacts'
                  } saved.`}
            </p>
          </div>
        </div>

        {contacts.length === 0 ? (
          <div className="app-empty-state">
            <div
              className="app-empty-state__mark"
              aria-hidden="true"
            >
              EC
            </div>

            <div>
              <h2>No emergency contacts yet</h2>
              <p>
                Use the contact form to add someone you trust.
              </p>
            </div>
          </div>
        ) : (
          <div className="contact-list">
            {contacts.map((contact) => {
              const editing =
                editingId === contact.id;

              return (
                <article
                  className={[
                    'contact-card',
                    editing
                      ? 'contact-card--editing'
                      : '',
                    draggedContactId ===
                    contact.id
                      ? 'contact-card--dragging'
                      : '',
                    dragOverContactId ===
                      contact.id &&
                    draggedContactId !==
                      contact.id
                      ? 'contact-card--drag-target'
                      : '',
                  ]
                    .filter(Boolean)
                    .join(' ')}
                  key={contact.id}
                  onDragOver={(event) => {
                    if (
                      !canReorderContacts ||
                      !draggedContactId ||
                      draggedContactId ===
                        contact.id
                    ) {
                      return;
                    }

                    event.preventDefault();

                    event.dataTransfer.dropEffect =
                      'move';

                    setDragOverContactId(
                      contact.id,
                    );
                  }}
                  onDrop={(event) =>
                    handleContactDrop(
                      event,
                      contact.id,
                    )
                  }
                >
                  <div className="contact-card__body">
                    <div>
                      <h3>{contact.name}</h3>

                      {contact.relationship ? (
                        <p className="contact-card__relationship">
                          {contact.relationship}
                        </p>
                      ) : null}

                    </div>

                    <dl className="contact-details">
                      <div>
                        <dt>Phone</dt>
                        <dd>
                          {contact.phoneNumber}
                        </dd>
                      </div>

                      {contact.email ? (
                        <div>
                          <dt>Email</dt>
                          <dd>{contact.email}</dd>
                        </div>
                      ) : null}
                    </dl>
                  </div>

                  <div className="contact-card__actions">
                    <button
                      className="contact-reorder-handle"
                      type="button"
                      draggable={
                        canReorderContacts
                      }
                      aria-label={`Reorder ${contact.name}. Drag to change priority, or use the up and down arrow keys.`}
                      title="Drag to reorder. Keyboard: ↑ or ↓"
                      onDragStart={(event) =>
                        handleContactDragStart(
                          event,
                          contact.id,
                        )
                      }
                      onDragEnd={() => {
                        setDraggedContactId(
                          null,
                        );
                        setDragOverContactId(
                          null,
                        );
                      }}
                      onKeyDown={(event) =>
                        handleReorderKeyDown(
                          event,
                          contact.id,
                        )
                      }
                      disabled={
                        !canReorderContacts
                      }
                    >
                      <span aria-hidden="true">
                        ⠿
                      </span>
                    </button>

                    <button
                      className="button button--secondary"
                      type="button"
                      onClick={() =>
                        startEditing(contact)
                      }
                      disabled={
                        pendingAction !== null ||
                        editing
                      }
                    >
                      {editing
                        ? 'Editing'
                        : 'Edit'}
                    </button>

                    <button
                      className="contact-delete-button"
                      type="button"
                      onClick={() =>
                        handleDelete(contact)
                      }
                      disabled={
                        pendingAction !== null ||
                        editing
                      }
                    >
                      {pendingAction ===
                      `delete:${contact.id}`
                        ? 'Removing…'
                        : 'Remove'}
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}

interface ContactFieldsProps {
  draft: ContactDraft;
  onChange: (draft: ContactDraft) => void;
  prefix: string;
  disabled: boolean;
}

function ContactFields({
  draft,
  onChange,
  prefix,
  disabled,
}: ContactFieldsProps) {
  const phoneExample =
    getExampleNumber(
      draft.countryCode,
      examples,
    );

  const formattedPhoneExample =
    phoneExample?.formatNational() ?? '';

  const phonePlaceholder =
    draft.countryCode === 'IN'
      ? formattedPhoneExample.replace(
          /^0(?=\d)/,
          '',
        )
      : formattedPhoneExample;

  return (
    <div className="app-form-grid">
      <div className="form-field">
        <label htmlFor={`${prefix}-name`}>
          Name
        </label>
        <input
          id={`${prefix}-name`}
          type="text"
          value={draft.name}
          onChange={(event) =>
            onChange({
              ...draft,
              name: event.target.value,
            })
          }
          autoComplete="name"
          required
          maxLength={160}
          disabled={disabled}
        />
      </div>

      <div className="form-field">
        <label htmlFor={`${prefix}-relationship`}>
          Relationship (optional)
        </label>
        <input
          id={`${prefix}-relationship`}
          type="text"
          value={draft.relationship}
          onChange={(event) =>
            onChange({
              ...draft,
              relationship: event.target.value,
            })
          }
          maxLength={80}
          disabled={disabled}
        />
      </div>

      <div className="form-field">
        <label htmlFor={`${prefix}-phone`}>
          Phone number
        </label>

        <div className="phone-field-group">
          <CountryCallingCodeSelect
            id={`${prefix}-country`}
            value={draft.countryCode}
            onChange={(countryCode) => {
              onChange({
                ...draft,
                countryCode,
                phoneNumber:
                  clampNationalPhoneDigits(
                    draft.phoneNumber,
                    countryCode,
                  ),
              });
            }}
            disabled={disabled}
          />

          <input
            id={`${prefix}-phone`}
            type="tel"
            value={draft.phoneNumber}
            onChange={(event) => {
              onChange({
                ...draft,
                phoneNumber:
                  clampNationalPhoneDigits(
                    event.target.value,
                    draft.countryCode,
                  ),
              });
            }}
            autoComplete="tel-national"
            inputMode="tel"
            placeholder={phonePlaceholder}
            required
            maxLength={20}
            disabled={disabled}
          />
        </div>
      </div>

      <div className="form-field">
        <label htmlFor={`${prefix}-email`}>
          Email address (optional)
        </label>
        <input
          id={`${prefix}-email`}
          type="email"
          value={draft.email}
          onChange={(event) =>
            onChange({
              ...draft,
              email: event.target.value,
            })
          }
          autoComplete="email"
          maxLength={320}
          disabled={disabled}
        />
      </div>
    </div>
  );
}
