export function isPlausibleEmailAddress(
  value: string,
): boolean {
  const email = value.trim();

  if (
    email.length === 0 ||
    email.length > 320 ||
    /\s/.test(email) ||
    email.includes(',')
  ) {
    return false;
  }

  const atIndex = email.indexOf('@');

  if (
    atIndex <= 0 ||
    atIndex !== email.lastIndexOf('@')
  ) {
    return false;
  }

  const localPart = email.slice(0, atIndex);
  const domain = email
    .slice(atIndex + 1)
    .toLocaleLowerCase();

  if (
    localPart.length === 0 ||
    domain.length === 0 ||
    domain.startsWith('.') ||
    domain.endsWith('.') ||
    !domain.includes('.')
  ) {
    return false;
  }

  const labels = domain.split('.');

  return labels.every(
    (label) =>
      label.length > 0 &&
      !label.startsWith('-') &&
      !label.endsWith('-') &&
      /^[A-Za-z0-9-]+$/.test(label),
  );
}

const commonEmailDomains = [
  'gmail.com',
  'outlook.com',
  'hotmail.com',
  'yahoo.com',
  'icloud.com',
  'proton.me',
  'protonmail.com',
] as const;

function editDistance(
  left: string,
  right: string,
): number {
  const previous = Array.from(
    { length: right.length + 1 },
    (_, index) => index,
  );

  for (
    let leftIndex = 1;
    leftIndex <= left.length;
    leftIndex += 1
  ) {
    const current = [leftIndex];

    for (
      let rightIndex = 1;
      rightIndex <= right.length;
      rightIndex += 1
    ) {
      const substitutionCost =
        left[leftIndex - 1] ===
        right[rightIndex - 1]
          ? 0
          : 1;

      current[rightIndex] = Math.min(
        current[rightIndex - 1] + 1,
        previous[rightIndex] + 1,
        previous[rightIndex - 1] +
          substitutionCost,
      );
    }

    for (
      let index = 0;
      index < current.length;
      index += 1
    ) {
      previous[index] = current[index];
    }
  }

  return previous[right.length];
}

export function suggestCommonEmailAddress(
  value: string,
): string | null {
  const email = value.trim();

  if (!isPlausibleEmailAddress(email)) {
    return null;
  }

  const atIndex = email.lastIndexOf('@');
  const localPart = email.slice(0, atIndex);
  const domain = email
    .slice(atIndex + 1)
    .toLocaleLowerCase();

  if (
    commonEmailDomains.some(
      (candidate) => candidate === domain,
    )
  ) {
    return null;
  }

  let closestDomain: string | null = null;
  let closestDistance =
    Number.POSITIVE_INFINITY;

  for (const candidate of commonEmailDomains) {
    if (candidate[0] !== domain[0]) {
      continue;
    }

    const distance = editDistance(
      domain,
      candidate,
    );

    if (distance < closestDistance) {
      closestDistance = distance;
      closestDomain = candidate;
    }
  }

  if (
    !closestDomain ||
    closestDistance > 2
  ) {
    return null;
  }

  return `${localPart}@${closestDomain}`;
}
