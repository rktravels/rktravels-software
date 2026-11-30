const fs = require('fs');
const path = require('path');

const files = [
  'app/bookings/page.tsx',
  'app/business-owners/page.tsx',
  'app/car-vendors/page.tsx',
  'app/companies/page.tsx',
  'app/credit/page.tsx',
  'app/customer-tariffs/page.tsx',
  'app/customers/page.tsx',
  'app/dashboard/page.tsx',
  'app/driver-trip-plan/page.tsx',
  'app/drivers/page.tsx',
  'app/employees/page.tsx',
  'app/entities/page.tsx',
  'app/locations/page.tsx',
  'app/payments/page.tsx',
  'app/plans/page.tsx',
  'app/staff/page.tsx',
  'app/tariffs/page.tsx',
  'app/vehicle-categories/page.tsx',
  'app/vehicles/page.tsx',
];

for (const relPath of files) {
  const filePath = path.join(process.cwd(), relPath);
  if (!fs.existsSync(filePath)) {
    console.log(`Skipping non-existent: ${relPath}`);
    continue;
  }

  let content = fs.readFileSync(filePath, 'utf8');

  if (!content.includes('Loader2')) {
    console.log(`No Loader2 in ${relPath}`);
    continue;
  }

  // 1. Check if Loader2 is the sole import from lucide-react
  const singleImportRegex = /import\s*\{\s*Loader2\s*\}\s*from\s*["']lucide-react["'];?\r?\n?/;
  if (singleImportRegex.test(content)) {
    content = content.replace(singleImportRegex, 'import { IosSpinner } from "@/components/IosSpinner";\n');
  } else {
    // Multi-item import: remove Loader2
    content = content.replace(/(\n\s*)Loader2,?\r?/g, '');
    content = content.replace(/,\s*Loader2/g, '');
    content = content.replace(/Loader2,\s*/g, '');

    // Add import { IosSpinner } from "@/components/IosSpinner";
    if (!content.includes('import { IosSpinner }')) {
      content = content.replace(/(from\s+["']lucide-react["'];?)/, '$1\nimport { IosSpinner } from "@/components/IosSpinner";');
    }
  }

  // 2. Replace JSX usages
  content = content.replace(/<Loader2\b/g, '<IosSpinner');
  content = content.replace(/<\/Loader2>/g, '</IosSpinner>');

  fs.writeFileSync(filePath, content, 'utf8');
  console.log(`Updated ${relPath}`);
}
