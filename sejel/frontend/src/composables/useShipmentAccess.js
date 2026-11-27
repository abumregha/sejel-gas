import { ref } from 'vue'
import api from '../api'

// Server-side capability probe for the shipments module. auth.py does not map
// the Sejel Company role into an SPA role, so role guesses in the UI are wrong
// for company users. One cached request per page load keeps every screen
// consistent and avoids fetching company-only fields for other roles.
const access = ref({
  is_company: false,
  can_write_company_fields: false,
  can_read_company_reports: false,
  can_create_shipment: true,
})
let pending = null

export function useShipmentAccess() {
  function load() {
    if (!pending) {
      pending = api
        .get('/shipments/my-access/')
        .then(({ data }) => {
          const value = data?.message || data || {}
          access.value = {
            is_company: !!value.is_company,
            can_write_company_fields: !!value.can_write_company_fields,
            can_read_company_reports: !!value.can_read_company_reports,
            can_create_shipment: value.can_create_shipment !== false,
          }
          return access.value
        })
        .catch(() => access.value)
    }
    return pending
  }

  return { access, load }
}
