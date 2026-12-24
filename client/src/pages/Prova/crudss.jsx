import React, { useState, useEffect } from 'react';

const ExplorerAndExpeditions = () => {
  // State variables
  const [explorers, setExplorers] = useState([]);
  const [expeditions, setExpeditions] = useState([]);
  const [showModal, setShowModal] = useState(false);
  const [modalMode, setModalMode] = useState(''); // 'explorer' or 'expedition'
  const [selectedEntity, setSelectedEntity] = useState(null); // Either Explorer or Expedition
  const [entityName, setEntityName] = useState('');
  const [nationality, setNationality] = useState('');
  const [destination, setDestination] = useState('');
  const [crewSize, setCrewSize] = useState('');
  const [selectedExplorerId, setSelectedExplorerId] = useState(null); // For linking Expeditions

  useEffect(() => {
    fetchExplorers();
    fetchExpeditions();
  }, []);

  const fetchExplorers = async () => {
    try {
      const response = await fetch('http://localhost:5000/api/explorers');
      const data = await response.json();
      setExplorers(data);
    } catch (error) {
      console.error('Error fetching explorers:', error);
    }
  };

  const fetchExpeditions = async () => {
    try {
      const response = await fetch('http://localhost:5000/api/expeditions');
      const data = await response.json();
      setExpeditions(data);
    } catch (error) {
      console.error('Error fetching expeditions:', error);
    }
  };

  const handleEditClick = (entity, mode) => {
    setModalMode(mode);
    setSelectedEntity(entity);

    if (mode === 'explorer') {
      setEntityName(entity.Name);
      setNationality(entity.Nationality);
    } else {
      setDestination(entity.Destination);
      setCrewSize(entity.CrewSize);
      setSelectedExplorerId(entity.ExplorerId); // Set Explorer ID for Expedition
    }

    setShowModal(true);
  };

  const handleDelete = async (entity, type) => {
    const url = type === 'explorer' 
      ? `http://localhost:5000/api/explorers/${entity.id}` 
      : `http://localhost:5000/api/expeditions/${entity.id}`;

    try {
      const response = await fetch(url, { method: 'DELETE' });
      if (!response.ok) throw new Error('Error deleting entity');
      
      fetchExplorers();
      fetchExpeditions();
    } catch (error) {
      console.error('Error deleting entity:', error);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    const updatedData = {
      Name: modalMode === 'explorer' ? entityName : undefined,
      Nationality: modalMode === 'explorer' ? nationality : undefined,
      Destination: modalMode === 'expedition' ? destination : undefined,
      CrewSize: modalMode === 'expedition' ? crewSize : undefined,
      ExplorerId: modalMode === 'expedition' ? selectedExplorerId : undefined,
    };

    const url = modalMode === 'explorer'
      ? 'http://localhost:5000/api/explorers'
      : 'http://localhost:5000/api/expeditions';

    const method = selectedEntity && selectedEntity.id ? 'PUT' : 'POST';

    try {
      const response = await fetch(url, {
        method,
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(updatedData),
      });

      if (!response.ok) throw new Error('Network response was not ok');
      
      fetchExplorers();
      fetchExpeditions();
      setShowModal(false); // Close modal
    } catch (error) {
      console.error('Error saving data:', error);
    }
  };

  return (
    <div className="p-4">
      <h1 className="text-2xl font-bold">Explorers and Expeditions</h1>

      {/* Explorer Section */}
      <h2 className="text-xl mt-4 font-semibold">Explorers</h2>
      <button
        onClick={() => handleEditClick({}, 'explorer')}
        className="bg-green-500 text-white px-4 py-1 rounded mt-2"
      >
        Add New Explorer
      </button>
      <ul className="mt-4 space-y-2">
        {explorers.map((explorer) => (
          <li key={explorer.id} className="flex justify-between items-center p-2 border rounded">
            <span>
              ID: {explorer.id} - Name: {explorer.Name} - Nationality: {explorer.Nationality}
            </span>
            <div>
              <button
                onClick={() => handleEditClick(explorer, 'explorer')}
                className="ml-2 bg-blue-500 text-white px-4 py-1 rounded"
              >
                Edit
              </button>
              <button
                onClick={() => handleDelete(explorer, 'explorer')}
                className="ml-2 bg-red-500 text-white px-4 py-1 rounded"
              >
                Delete
              </button>
            </div>
          </li>
        ))}
      </ul>

      {/* Expedition Section */}
      <h2 className="text-xl mt-6 font-semibold">Expeditions</h2>
      <button
        onClick={() => handleEditClick({}, 'expedition')}
        className="bg-green-500 text-white px-4 py-1 rounded mt-2"
      >
        Add New Expedition
      </button>
      <ul className="mt-4 space-y-2">
        {expeditions.map((expedition) => (
          <li key={expedition.id} className="flex justify-between items-center p-2 border rounded">
            <span>
              ID: {expedition.id} - Destination: {expedition.Destination} - Crew Size: {expedition.CrewSize} - Explorer ID: {expedition.ExplorerId}
            </span>
            <div>
              <button
                onClick={() => handleEditClick(expedition, 'expedition')}
                className="ml-2 bg-blue-500 text-white px-4 py-1 rounded"
              >
                Edit
              </button>
              <button
                onClick={() => handleDelete(expedition, 'expedition')}
                className="ml-2 bg-red-500 text-white px-4 py-1 rounded"
              >
                Delete
              </button>
            </div>
          </li>
        ))}
      </ul>

      {/* Modal for Adding/Editing Explorers and Expeditions */}
      {showModal && (
        <div className="fixed inset-0 flex items-center justify-center bg-gray-900 bg-opacity-50">
          <div className="bg-white p-8 rounded shadow-lg max-w-lg w-full">
            <h2 className="text-xl font-bold mb-4">{modalMode === 'explorer' ? 'Explorer' : 'Expedition'}</h2>
            <form onSubmit={handleSubmit}>
              {modalMode === 'explorer' && (
                <>
                  <div className="mb-4">
                    <label className="block text-sm font-medium mb-1">Name</label>
                    <input
                      type="text"
                      value={entityName}
                      onChange={(e) => setEntityName(e.target.value)}
                      required
                      className="border p-2 rounded w-full"
                    />
                  </div>
                  <div className="mb-4">
                    <label className="block text-sm font-medium mb-1">Nationality</label>
                    <input
                      type="text"
                      value={nationality}
                      onChange={(e) => setNationality(e.target.value)}
                      required
                      className="border p-2 rounded w-full"
                    />
                  </div>
                </>
              )}

              {modalMode === 'expedition' && (
                <>
                  <div className="mb-4">
                    <label className="block text-sm font-medium mb-1">Destination</label>
                    <input
                      type="text"
                      value={destination}
                      onChange={(e) => setDestination(e.target.value)}
                      required
                      className="border p-2 rounded w-full"
                    />
                  </div>
                  <div className="mb-4">
                    <label className="block text-sm font-medium mb-1">Crew Size</label>
                    <input
                      type="number"
                      value={crewSize}
                      onChange={(e) => setCrewSize(e.target.value)}
                      required
                      className="border p-2 rounded w-full"
                    />
                  </div>
                  <div className="mb-4">
                    <label className="block text-sm font-medium mb-1">Select Explorer</label>
                    <select
                      value={selectedExplorerId}
                      onChange={(e) => setSelectedExplorerId(e.target.value)}
                      className="border p-2 rounded w-full"
                    >
                      <option value="">Select Explorer</option>
                      {explorers.map((explorer) => (
                        <option key={explorer.id} value={explorer.id}>
                          {explorer.Name}
                        </option>
                      ))}
                    </select>
                  </div>
                </>
              )}

              <div className="flex justify-end mt-4">
                <button
                  onClick={() => setShowModal(false)}
                  type="button"
                  className="bg-gray-500 text-white px-4 py-2 rounded mr-2"
                >
                  Cancel
                </button>
                <button type="submit" className="bg-green-500 text-white px-4 py-2 rounded">
                  {selectedEntity ? 'Update' : 'Save'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default ExplorerAndExpeditions;
