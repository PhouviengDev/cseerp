import { NextResponse } from 'next/server';
import { supabase } from '@/lib/supabase';

export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  const DEFAULT_EMPLOYEE_API_URL = 'http://114.129.29.42:2024/api/user';
  const DEFAULT_EMPLOYEE_API_KEY = 'CSE-PROJECT-CENTER';
  const DEFAULT_EMPLOYEE_API_HEADER = 'x-api-key';

  const apiUrl = process.env.EMPLOYEE_API_URL || process.env.NEXT_PUBLIC_EMPLOYEE_API_URL || DEFAULT_EMPLOYEE_API_URL;
  const apiKey = process.env.EMPLOYEE_API_KEY || process.env.EMPLOYEE_API_TOKEN || DEFAULT_EMPLOYEE_API_KEY;
  const apiHeader = process.env.EMPLOYEE_API_HEADER || DEFAULT_EMPLOYEE_API_HEADER;
  
  // Smart prefix detection: if header is x-api-key, default prefix is empty ("")
  let apiPrefix = process.env.EMPLOYEE_API_PREFIX;
  if (apiPrefix === undefined) {
    apiPrefix = apiHeader.toLowerCase().includes('api-key') || apiHeader.toLowerCase().includes('apikey') ? '' : 'Bearer ';
  }

  // 1. If an external Employee API is provided in .env.local
  if (apiUrl) {
    try {
      const headers: Record<string, string> = {
        'Accept': 'application/json',
      };

      if (apiKey) {
        headers[apiHeader] = apiPrefix ? `${apiPrefix}${apiKey}` : apiKey;
      }

      const response = await fetch(apiUrl, {
        method: 'GET',
        headers,
        cache: 'no-store',
      });

      if (!response.ok) {
        throw new Error(`External API responded with status ${response.status}: ${response.statusText}`);
      }

      const rawData = await response.json();

      // Check if API returned an error code
      if (rawData?.ERROR_CODE && rawData.ERROR_CODE !== '00' && rawData.ERROR_CODE !== 0 && rawData.ERROR_CODE !== '0') {
        throw new Error(`API Error ${rawData.ERROR_CODE}: ${rawData.ERROR_DESC || 'Unknown error'}`);
      }

      // Normalize various common API response shapes:
      // Case 1: UPPERCASE DATA -> rawData.DATA
      // Case 2: Direct array: [ { ... }, ... ]
      // Case 3: Paginated/nested: { data: [ ... ] } or { results: [ ... ] } or { employees: [ ... ] }
      let list: any[] = [];
      if (Array.isArray(rawData)) {
        list = rawData;
      } else if (Array.isArray(rawData?.DATA)) {
        list = rawData.DATA;
      } else if (Array.isArray(rawData?.data)) {
        list = rawData.data;
      } else if (Array.isArray(rawData?.results)) {
        list = rawData.results;
      } else if (Array.isArray(rawData?.employees)) {
        list = rawData.employees;
      } else if (Array.isArray(rawData?.items)) {
        list = rawData.items;
      } else if (Array.isArray(rawData?.users)) {
        list = rawData.users;
      }

      if (list.length > 0) {
        const employees = list.map((item: any) => {
          if (typeof item === 'string') {
            return { 
              label: item, 
              value: item, 
              id: item,
              searchKey: item 
            };
          }

          // Support both UPPERCASE (CSE User API) and lowercase field names
          const nameLa = item.FULL_NAME_LA || item.fullNameLa || item.full_name_la;
          const nameEn = item.FULL_NAME_EN || item.fullNameEn || item.full_name_en;
          const genericName = 
            item.name || 
            item.full_name || 
            item.fullName || 
            item.employee_name || 
            item.employeeName || 
            item.emp_name ||
            (item.first_name && item.last_name ? `${item.first_name} ${item.last_name}` : null) ||
            item.first_name ||
            item.username ||
            item.title;

          const primaryName = nameLa || genericName || nameEn || String(item.EMP_ID || item.id || '');
          const secondaryName = nameEn && nameEn !== primaryName ? nameEn : null;

          const code = item.USER_NAME || item.code || item.emp_code || item.employee_code || item.badge_id || (item.EMP_ID ? `EMP${item.EMP_ID}` : null);
          const department = item.TEAM_NAME || item.SEC_NAME || item.department || item.dept || item.department_name;
          const position = item.POS_NAME || item.POS_NAME_EN || item.position || item.job_title || item.title;
          const branch = item.BR_NAME || item.branch;
          const email = item.EMAIL || item.email;
          const mobile = item.MOBILE || item.phone || item.tel;
          const picture = item.PICTURE || item.picture || item.avatar;

          // Display label: e.g. "ທ່ານ ຈັນທະໜອມ ພົມມະນີ (CSE078)"
          const label = code && String(code) !== primaryName 
            ? `${primaryName} (${code})` 
            : primaryName;

          // Rich searchKey so user can type Lao name, English name, or Badge Code
          const searchKey = [primaryName, secondaryName, code, position, department, branch]
            .filter(Boolean)
            .join(' ');

          return {
            label: label || 'Unknown',
            value: primaryName || 'Unknown',
            id: item.EMP_ID || item.id || code || primaryName,
            code: code || null,
            name_la: nameLa || null,
            name_en: nameEn || null,
            department: department || null,
            position: position || null,
            branch: branch || null,
            email: email || null,
            phone: mobile || null,
            picture: picture || null,
            searchKey,
            raw: item,
          };
        }).filter((e: any) => Boolean(e.value && e.value !== 'Unknown'));

        return NextResponse.json({
          success: true,
          source: 'external_api',
          count: employees.length,
          employees,
        });
      }
    } catch (err: any) {
      console.warn('[API /api/employees] External API fetch failed, falling back to Supabase:', err.message);
      // Fallback gracefully to Supabase database
    }
  }

  // 2. Fallback: Query Supabase database
  try {
    const { data: dbEmployees, error: dbError } = await (supabase as any)
      .from('employees')
      .select('*, departments(name)')
      .order('name');

    if (dbError) throw dbError;

    const employees = (dbEmployees || []).map((e: any) => {
      const code = e.code || e.employee_id || e.id_number;
      const deptName = e.departments?.name;
      const label = code ? `${e.name} (${code})` : e.name;

      return {
        label,
        value: e.name,
        id: e.id,
        code: code || null,
        department: deptName || null,
        searchKey: `${e.name} ${code || ''} ${deptName || ''}`.trim(),
      };
    });

    return NextResponse.json({
      success: true,
      source: 'supabase',
      count: employees.length,
      employees,
    });
  } catch (err: any) {
    return NextResponse.json(
      { success: false, error: err.message, employees: [] },
      { status: 500 }
    );
  }
}
