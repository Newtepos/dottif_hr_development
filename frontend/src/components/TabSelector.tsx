const TabSelector = <T extends string>({ tab, tabMenu, setActiveTab }: { tab: T, tabMenu: T[], setActiveTab: (tab: T) => void }) => {    
    const tabMenuStle = 'text-[12px] rounded-full cursor-pointer shadow-md px-4 py-2'
    const activeStyle = 'text-white font-bold bg-black';
    const inactiveStyle = 'font-normal bg-[#EAEAEA]';

    return (
        <div className="tab-selector flex gap-2">
            {tabMenu.map((tabItem) => (
                <div key={tabItem} className={`${tabMenuStle} ${tab === tabItem ? activeStyle : inactiveStyle}`} onClick={() => setActiveTab(tabItem)}>{tabItem}</div>
            ))}
        </div>
    )
}

export default TabSelector;