
pipeline {
    agent {
        label 'rootless-docker'
    }

    stages {

        stage('Environment Check') {
            steps {
                sh '''
                    echo "===== SYSTEM ====="
                    whoami
                    pwd

                    echo "===== DOCKER ====="
                    docker --version
                    docker compose version

                    echo "===== PROJECT FILES ====="
                    ls -la
                    ls -la client
                    ls -la server
                '''
            }
        }

        stage('Build Docker Images') {
            steps {
                sh '''
                    docker compose build backend frontend
                '''
            }
        }
    }
}
