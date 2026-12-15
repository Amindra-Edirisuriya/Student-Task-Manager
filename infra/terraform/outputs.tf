output "resource_group" {
  value = azurerm_resource_group.main.name
}

output "public_ip" {
  description = "Use this as VM_HOST in the Student-Task-Manager-CD Jenkins job"
  value       = azurerm_public_ip.vm.ip_address
}

output "ssh_command" {
  value = "ssh -i ~/.ssh/stm_azure ${var.admin_username}@${azurerm_public_ip.vm.ip_address}"
}

output "app_url" {
  value = "http://${azurerm_public_ip.vm.ip_address}"
}

output "app_dns_url" {
  description = "Friendly URL for the app"
  value       = "http://${azurerm_public_ip.vm.fqdn}"
}
