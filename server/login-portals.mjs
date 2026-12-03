export function portalAcceptsRole(portal, role) {
 return ['student','teacher','assistant','admin'].includes(portal) && (portal === role || portal === 'teacher' && role === 'assistant');
}
