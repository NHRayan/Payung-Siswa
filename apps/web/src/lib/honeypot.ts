// Author: Nahid Hasan Rayan (NHR)
// Paths no real visitor asks for. Anything hitting them is a scanner looking for a way in; the
// proxy sends them to /api/v1/hp, which records the probe and answers 404.
export const HONEYPOT = /^\/(wp-admin|wp-login\.php|xmlrpc\.php|\.env|\.git|phpmyadmin|pma|admin\.php|administrator|config\.(json|php|yml)|server-status|\.aws|\.ssh|backup\.(zip|sql|tar)|db\.sql|actuator|vendor\/phpunit|cgi-bin|boaform|HNAP1|owa)(\/|$|\?|\.)/i
