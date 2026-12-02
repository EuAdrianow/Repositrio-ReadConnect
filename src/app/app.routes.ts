
import { Routes } from '@angular/router';

import { MainLayout } from './layouts/main-layout/main-layout';

import {
    authGuard,
    guestGuard
} from './guards/auth-guard';
import { interacaoGuard } from './guards/interacao-guard';
import { adminGuard } from './guards/admin-guard';

export const routes: Routes = [

    {
        path: 'login',
        loadComponent: () => import('./pages/login/login').then(m => m.Login),
        canActivate: [guestGuard]
    },

    {
        path: 'cadastro',
        loadComponent: () => import('./pages/cadastro/cadastro').then(m => m.Cadastro),
        canActivate: [guestGuard]
    },

    {
        path: '',
        component: MainLayout,
        canActivate: [authGuard],
        canActivateChild: [authGuard],

        children: [
            { path: 'notificacoes', canActivate: [interacaoGuard], loadComponent: () => import('./pages/notificacoes/notificacoes').then(m => m.Notificacoes) },
            { path: 'privacidade', canActivate: [interacaoGuard], loadComponent: () => import('./pages/privacidade/privacidade').then(m => m.Privacidade) },
            { path: 'perfil/:id', loadComponent: () => import('./pages/perfil-publico/perfil-publico').then(m => m.PerfilPublico) },
            { path: 'comunidade', loadComponent: () => import('./pages/comunidade/comunidade').then(m => m.Comunidade) },
            { path: 'sugestoes', loadComponent: () => import('./pages/sugestoes/sugestoes').then(m => m.Sugestoes) },
            { path: 'suporte', loadComponent: () => import('./pages/suporte/suporte').then(m => m.Suporte) },
            { path: 'admin', canActivate: [adminGuard], loadComponent: () => import('./pages/admin/admin').then(m => m.Admin) },

            {
                path: '',
                loadComponent: () => import('./pages/home/home').then(m => m.Home)
            },

            {
                path: 'biblioteca',
                loadComponent: () => import('./pages/biblioteca/biblioteca').then(m => m.Biblioteca)
            },

            {
                path: 'obra/:id',
                loadComponent: () => import('./pages/detalhes-obra/detalhes-obra').then(m => m.DetalhesObra)
            },

            {
                path: 'nova-analise',
                loadComponent: () => import('./pages/nova-analise/nova-analise').then(m => m.NovaAnalise),
                canActivate: [interacaoGuard]
            },
            {
                path: 'editar-analise/:id',
                loadComponent: () => import('./pages/nova-analise/nova-analise').then(m => m.NovaAnalise),
                canActivate: [interacaoGuard]
            },
            {
                path: 'minhas-analises',
                loadComponent: () => import('./pages/minhas-analises/minhas-analises').then(m => m.MinhasAnalises),
                canActivate: [interacaoGuard]
            },
            {
                path: 'perfil',
                loadComponent: () => import('./pages/perfil/perfil').then(m => m.Perfil),
                canActivate: [interacaoGuard]
            },

        ]
    },

    {
        path: '404',
        loadComponent: () => import('./pages/not-found/not-found').then(m => m.NotFound)
    },

    {
        path: '**',
        redirectTo: '404'
    }

];