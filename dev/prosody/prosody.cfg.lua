admins = {}

modules_enabled = {
  "roster"; "saslauth"; "disco"; "carbons"; "pep"; "ping"; "time"; "version";
  "admin_shell"; "http"; "invites"; "invites_register"; "invites_register_api";
}

allow_registration = false
c2s_require_encryption = false
authentication = "internal_hashed"
storage = "internal"
http_default_host = "localhost"
http_ports = { 5280 }
http_interfaces = { "*" }
https_ports = {}
log = { { levels = { min = "info" }, to = "console" } }

VirtualHost "localhost"
