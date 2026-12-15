variable "subscription_id" {
  description = "Azure subscription ID (az account show --query id -o tsv)"
  type        = string
}

variable "project_name" {
  description = "Prefix for every resource name"
  type        = string
  default     = "stm"
}

variable "location" {
  description = "Azure region. Student subscriptions may only allow some regions."
  type        = string
  default     = "southeastasia"
}

variable "vm_size" {
  description = "VM size. Standard_B2s = 2 vCPU / 4 GB, enough for frontend + backend + MongoDB."
  type        = string
  default     = "Standard_B2s"
}

variable "admin_username" {
  description = "Linux admin user on the VM"
  type        = string
  default     = "azureuser"
}

variable "ssh_public_key_path" {
  description = "Path to the SSH PUBLIC key that may log in to the VM"
  type        = string
  default     = "~/.ssh/stm_azure.pub"
}

variable "ssh_allowed_cidr" {
  description = "Only this IP range may SSH in, e.g. \"203.0.113.10/32\" (your public IP). Never 0.0.0.0/0."
  type        = string

  validation {
    condition     = can(cidrhost(var.ssh_allowed_cidr, 0)) && var.ssh_allowed_cidr != "0.0.0.0/0"
    error_message = "ssh_allowed_cidr must be a valid CIDR and must not be 0.0.0.0/0."
  }
}

variable "os_disk_size_gb" {
  description = "OS disk size (MongoDB data lives on it in the Docker volume)"
  type        = number
  default     = 30
}

variable "tags" {
  description = "Tags added to every resource"
  type        = map(string)
  default = {
    project = "student-task-manager"
    owner   = "amindra"
    purpose = "devops-coursework"
  }
}

variable "dns_label" {
  description = "Azure DNS name: <dns_label>.<region>.cloudapp.azure.com (lowercase letters, numbers, hyphens; unique in the region)"
  type        = string
  default     = "stm-amindra"

  validation {
    condition     = can(regex("^[a-z][a-z0-9-]{1,61}[a-z0-9]$", var.dns_label))
    error_message = "dns_label must start with a letter and use only lowercase letters, numbers and hyphens."
  }
}

variable "teammate_ssh_cidr" {
  description = "Extra IP range allowed to SSH (teammate's MacBook), e.g. \"61.245.170.229/32\". Empty = no extra rule."
  type        = string
  default     = ""
}
